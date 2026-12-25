import { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { queryActiveTasks } from '@/lib/tasks';
import { SURPRISE_PROMPTS } from '@/lib/surprise';
import { getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';

export async function POST(req: NextRequest) {
  try {
    const viewer = await getCurrentUser();
    enforceRateLimit(`surprise:${viewer?.id || getClientIp(req)}`, RATE_LIMITS.surprise);
    await ensureMigrated();
    const db = getDb();

    const sp = req.nextUrl.searchParams;
    const type = (sp.get('type') as 'all' | 'paid' | 'free') || 'all';
    const category = sp.get('category') || 'all';
    const city = sp.get('city') || viewer?.locationCity || undefined;

    // Fetch live active tasks (never auto-matches romantic/dating tasks without explicit opt-in)
    const { tasks } = await queryActiveTasks({
      type,
      category,
      city: city && category === 'all' ? undefined : undefined,
      includeDatingOptIn: false, // Never auto-match romantic encounters
      viewerId: viewer?.id ?? null,
      limit: 40,
      sort: 'newest',
    });

    const filteredPrompts = SURPRISE_PROMPTS.filter((p) => {
      if (type === 'paid') return false;
      if (category !== 'all' && p.categorySlug !== category) return false;
      return true;
    });

    // Prefer real live tasks (~70% chance when available), otherwise fun mini-prompt
    const pickTask = tasks.length > 0 && (filteredPrompts.length === 0 || Math.random() < 0.72);
    const nowIso = new Date().toISOString();

    if (pickTask) {
      // Weight slightly higher for tasks in viewer's city
      const weighted: typeof tasks = [];
      for (const t of tasks) {
        weighted.push(t);
        if (city && t.city.toLowerCase() === city.toLowerCase()) weighted.push(t);
      }
      const chosen = weighted[Math.floor(Math.random() * weighted.length)]!;
      await db.execute({
        sql: `INSERT INTO surprise_history (id, user_id, task_id, prompt_key, created_at) VALUES (?, ?, ?, NULL, ?)`,
        args: [newId('srp'), viewer?.id ?? null, chosen.id, nowIso],
      });
      return jsonOk({
        kind: 'task',
        item: {
          id: chosen.id,
          title: chosen.title,
          description: chosen.description,
          categoryName: chosen.category.name,
          categorySlug: chosen.category.slug,
          categoryColor: chosen.category.color,
          taskType: chosen.taskType,
          rewardAmountMinor: chosen.rewardAmountMinor,
          currency: chosen.currency,
          locationMode: chosen.locationMode,
          city: chosen.city,
          expiresAt: chosen.expiresAt,
          consentRequired: chosen.consentRequired,
        },
      });
    }

    const pool = filteredPrompts.length > 0 ? filteredPrompts : SURPRISE_PROMPTS;
    const prompt = pool[Math.floor(Math.random() * pool.length)]!;
    await db.execute({
      sql: `INSERT INTO surprise_history (id, user_id, task_id, prompt_key, created_at) VALUES (?, ?, NULL, ?, ?)`,
      args: [newId('srp'), viewer?.id ?? null, prompt.key, nowIso],
    });
    return jsonOk({
      kind: 'prompt',
      item: {
        key: prompt.key,
        title: prompt.title,
        description: prompt.description,
        categorySlug: prompt.categorySlug,
        categoryColor: '#C8FF00',
        taskType: 'free',
        locationMode: prompt.locationMode,
        estimatedTime: prompt.estimatedTime,
        vibe: prompt.vibe,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
