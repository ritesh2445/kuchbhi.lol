import { NextRequest } from 'next/server';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { queryActiveTasks } from '@/lib/tasks';
import { taskCreateSchema } from '@/lib/validation';
import { computePublicExpiresAt } from '@/lib/lifecycle';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  try {
    const viewer = await getCurrentUser();
    const sp = req.nextUrl.searchParams;
    const minMajor = sp.get('minReward') ? Number(sp.get('minReward')) : undefined;
    const maxMajor = sp.get('maxReward') ? Number(sp.get('maxReward')) : undefined;
    const includeDating = sp.get('includeDating') === 'true' && Boolean(viewer?.datingOptIn);

    const data = await queryActiveTasks({
      q: sp.get('q') || undefined,
      category: sp.get('category') || undefined,
      type: (sp.get('type') as 'all' | 'paid' | 'free') || 'all',
      city: sp.get('city') || undefined,
      country: sp.get('country') || undefined,
      locationMode: (sp.get('locationMode') as 'all' | 'remote' | 'in_person' | 'hybrid') || 'all',
      minRewardMinor: minMajor && !Number.isNaN(minMajor) ? Math.round(minMajor * 100) : undefined,
      maxRewardMinor: maxMajor && !Number.isNaN(maxMajor) ? Math.round(maxMajor * 100) : undefined,
      sort: (sp.get('sort') as 'trending' | 'newest' | 'reward_high' | 'expiring_soon' | 'recommended') || 'trending',
      featuredOnly: sp.get('featured') === 'true',
      includeDatingOptIn: includeDating,
      viewerId: viewer?.id ?? null,
      limit: sp.get('limit') ? Number(sp.get('limit')) : 18,
      offset: sp.get('offset') ? Number(sp.get('offset')) : 0,
    });

    return viewer ? jsonOk(data) : jsonOkCached(data, 20, 120);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`task-create:${user.id}`, RATE_LIMITS.taskCreate);

    const data = taskCreateSchema.parse(await req.json());
    const safety = screenContentForSafety(`${data.title}\n${data.description}\n${data.completionRequirements}`);
    if (!safety.allowed) {
      throw new ApiError(
        400,
        'POLICY_VIOLATION',
        `This task violates Ajeeb safety rules (${safety.flagReason}). Keep tasks safe, legal, and consensual.`
      );
    }

    await ensureMigrated();
    const db = getDb();

    const catRes = await db.execute({
      sql: `SELECT id, is_sensitive_opt_in, is_active FROM task_categories WHERE id = ? OR slug = ? LIMIT 1`,
      args: [data.categoryId, data.categoryId],
    });
    const cat = catRes.rows[0];
    if (!cat || Number(cat.is_active) !== 1) {
      throw new ApiError(400, 'INVALID_CATEGORY', 'Selected category does not exist.');
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const taskId = newId('tsk');
    const publishedAt = data.status === 'active' ? nowIso : null;
    const expiresAt = data.status === 'active' ? computePublicExpiresAt(now, data.deadlineAt) : null;
    // Direct-to-brand model: all community drops are free to join (monetized via boosts, passes & billboard)
    const rewardMinor = 0;
    const consentRequired = Number(cat.is_sensitive_opt_in) === 1 || data.consentRequired ? 1 : 0;

    await db.execute({
      sql: `INSERT INTO tasks
            (id, creator_id, category_id, title, description, completion_requirements,
             task_type, reward_amount_minor, currency, location_mode, city, region, country,
             visibility, consent_required, age_gate_18_plus, status, is_featured, is_demo_seed,
             gift_title, deadline_at, published_at, expires_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'free', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, 0, ?, ?, ?, ?, ?, ?)`,
      args: [
        taskId,
        user.id,
        String(cat.id),
        data.title,
        data.description,
        data.completionRequirements,
        rewardMinor,
        data.currency,
        data.locationMode,
        data.city,
        data.region,
        data.country.toUpperCase(),
        data.visibility,
        consentRequired,
        data.status,
        data.giftTitle?.trim() || null,
        data.deadlineAt ?? expiresAt,
        publishedAt,
        expiresAt,
        nowIso,
        nowIso,
      ],
    });

    for (let i = 0; i < data.media.length; i++) {
      const m = data.media[i]!;
      await db.execute({
        sql: `INSERT INTO task_media (id, task_id, storage_key, public_url, mime_type, size_bytes, sort_order, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [newId('tm'), taskId, m.storageKey, m.publicUrl, m.mimeType, m.sizeBytes, i, nowIso],
      });
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'task.created',
      entityType: 'task',
      entityId: taskId,
      ipAddress: getClientIp(req),
      metadata: { taskType: data.taskType, rewardMinor, currency: data.currency, expiresAt },
    });

    return jsonOk({ id: taskId, status: data.status, expiresAt }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
