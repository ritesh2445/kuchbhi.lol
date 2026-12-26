import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import {
  CHAOS_BUDDIES,
  DIVE_PACKS,
  DIVE_PROMPT_BANK,
  getDailyIssueNumber,
  getPromptsForPack,
  getTodayDayKey,
  normalizeDiveAnswer,
  scoreDiveAnswer,
  type DivePrompt,
} from '@/lib/dive';
import { screenContentForSafety } from '@/lib/safety';
import { assertCsrf, getClientIp, jsonError, jsonOk, ApiError } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { parseJsonArray } from '@/lib/format';

const submitAnswerSchema = z.object({
  promptId: z.string().min(1),
  packId: z.string().default('daily'),
  answer: z.string().trim().min(1).max(80),
  guestKey: z.string().max(80).optional(),
  roundIndex: z.number().int().min(0).max(10).optional(),
});

const createQuestionSchema = z.object({
  question: z.string().trim().min(8, 'Question must be at least 8 characters.').max(140),
  hint: z.string().trim().max(100).optional(),
  category: z.string().trim().min(2).max(28).optional().default('Community'),
  authorHandle: z.string().trim().min(2).max(28).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const packId = req.nextUrl.searchParams.get('pack') || 'daily';
    const dayKey = getTodayDayKey();

    let prompts: Array<{
      id: string;
      packId: string;
      category: string;
      question: string;
      hint: string;
      timeLimitSec: number;
      authorHandle?: string;
    }> = [];

    if (packId === 'community') {
      const qRes = await db.execute({
        sql: `SELECT id, category, question, hint, author_handle
              FROM dive_questions
              WHERE status = 'active'
              ORDER BY created_at DESC
              LIMIT 10`,
        args: [],
      });
      prompts = qRes.rows.map((r) => ({
        id: String(r.id),
        packId: 'community',
        category: String(r.category || 'Community'),
        question: String(r.question),
        hint: String(r.hint || 'Type the rarest real answer you can think of!'),
        timeLimitSec: 30,
        authorHandle: String(r.author_handle || '@human'),
      }));
    } else {
      prompts = getPromptsForPack(packId, dayKey).map((p) => ({
        id: p.id,
        packId: p.packId,
        category: p.category,
        question: p.question,
        hint: p.hint,
        timeLimitSec: p.timeLimitSec,
      }));
    }

    let profile: {
      currentStreak: number;
      bestStreak: number;
      totalDepthMeters: number;
      gamesPlayed: number;
      streakFreezes: number;
      unlockedBuddies: string[];
      equippedBuddy: string;
    } | null = null;

    let unlockedSkus: string[] = [];

    if (user) {
      const [profRes, purRes] = await Promise.all([
        db.execute({ sql: `SELECT * FROM dive_profiles WHERE user_id = ? LIMIT 1`, args: [user.id] }),
        db.execute({
          sql: `SELECT sku FROM store_purchases WHERE user_id = ? AND status = 'paid' AND (expires_at IS NULL OR expires_at > ?)`,
          args: [user.id, new Date().toISOString()],
        }),
      ]);
      const r = profRes.rows[0];
      if (r) {
        profile = {
          currentStreak: Number(r.current_streak ?? 0),
          bestStreak: Number(r.best_streak ?? 0),
          totalDepthMeters: Number(r.total_depth_meters ?? 0),
          gamesPlayed: Number(r.games_played ?? 0),
          streakFreezes: Number(r.streak_freezes ?? 0),
          unlockedBuddies: parseJsonArray<string>(String(r.unlocked_buddies_json ?? '["baby_chai"]')),
          equippedBuddy: String(r.equipped_buddy ?? 'baby_chai'),
        };
      }
      unlockedSkus = purRes.rows.map((x) => String(x.sku));
    }

    const totalTodayRes = await db.execute({
      sql: `SELECT COUNT(*) AS cnt FROM dive_submissions WHERE day_key = ?`,
      args: [dayKey],
    });

    return jsonOk({
      dayKey,
      issueNumber: getDailyIssueNumber(dayKey),
      packId,
      packs: DIVE_PACKS,
      buddies: CHAOS_BUDDIES,
      prompts,
      profile,
      unlockedSkus,
      todayPlaysCount: Number(totalTodayRes.rows[0]?.cnt ?? 0),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`dive:${ip}`, RATE_LIMITS.general);

    const data = submitAnswerSchema.parse(await req.json());
    await ensureMigrated();
    const db = getDb();

    let prompt: DivePrompt | undefined = DIVE_PROMPT_BANK.find((p) => p.id === data.promptId);
    if (!prompt) {
      const customRes = await db.execute({
        sql: `SELECT id, category, question, hint FROM dive_questions WHERE id = ? AND status = 'active' LIMIT 1`,
        args: [data.promptId],
      });
      const r = customRes.rows[0];
      if (r) {
        prompt = {
          id: String(r.id),
          packId: 'community',
          category: String(r.category || 'Community'),
          question: String(r.question),
          hint: String(r.hint || ''),
          timeLimitSec: 30,
          commonAnswers: [],
          midAnswers: [],
          rareAnswers: [],
        };
      }
    }
    if (!prompt) {
      throw new ApiError(404, 'PROMPT_NOT_FOUND', 'Dive prompt not found.');
    }

    const user = await getCurrentUser();
    const dayKey = getTodayDayKey();
    const normalized = normalizeDiveAnswer(data.answer);

    // Fetch live crowd stats for this prompt on today's board
    const [sameRes, totalRes] = await Promise.all([
      db.execute({
        sql: `SELECT COUNT(*) AS cnt FROM dive_submissions WHERE prompt_id = ? AND normalized_answer = ?`,
        args: [prompt.id, normalized],
      }),
      db.execute({
        sql: `SELECT COUNT(*) AS cnt FROM dive_submissions WHERE prompt_id = ?`,
        args: [prompt.id],
      }),
    ]);

    const sameCount = Number(sameRes.rows[0]?.cnt ?? 0);
    const totalCount = Number(totalRes.rows[0]?.cnt ?? 0);
    const scored = scoreDiveAnswer(prompt, data.answer, sameCount, totalCount);

    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO dive_submissions
            (id, day_key, prompt_id, user_id, guest_key, raw_answer, normalized_answer, depth_meters, rarity_tier, pack_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        newId('div'),
        dayKey,
        prompt.id,
        user?.id ?? null,
        data.guestKey ?? null,
        data.answer.slice(0, 80),
        scored.normalized,
        scored.depthMeters,
        scored.rarityTier,
        data.packId,
        nowIso,
      ],
    });

    // Update signed-in user's streak & unlockable Chaos Buddies
    let newlyUnlockedBuddies: string[] = [];
    if (user) {
      const existing = await db.execute({
        sql: `SELECT * FROM dive_profiles WHERE user_id = ? LIMIT 1`,
        args: [user.id],
      });
      const row = existing.rows[0];
      const prevStreak = row ? Number(row.current_streak ?? 0) : 0;
      const prevBest = row ? Number(row.best_streak ?? 0) : 0;
      const prevDepth = row ? Number(row.total_depth_meters ?? 0) : 0;
      const prevGames = row ? Number(row.games_played ?? 0) : 0;
      const lastDay = row?.last_played_day ? String(row.last_played_day) : null;
      const prevBuddies = row
        ? parseJsonArray<string>(String(row.unlocked_buddies_json ?? '["baby_chai"]'))
        : ['baby_chai'];

      let nextStreak = prevStreak;
      if (lastDay !== dayKey) {
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        nextStreak = lastDay === yesterday ? prevStreak + 1 : 1;
      }
      const nextBest = Math.max(prevBest, nextStreak);
      const nextDepth = prevDepth + scored.depthMeters;
      const nextGames = prevGames + 1;

      const buddySet = new Set(prevBuddies);
      for (const b of CHAOS_BUDDIES) {
        if (buddySet.has(b.id)) continue;
        if (b.minStreak && nextStreak >= b.minStreak) {
          buddySet.add(b.id);
          newlyUnlockedBuddies.push(b.id);
        } else if (b.minTotalDepth && nextDepth >= b.minTotalDepth) {
          buddySet.add(b.id);
          newlyUnlockedBuddies.push(b.id);
        }
      }

      await db.execute({
        sql: `INSERT INTO dive_profiles
              (user_id, current_streak, best_streak, total_depth_meters, games_played, last_played_day, unlocked_buddies_json, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(user_id) DO UPDATE SET
                current_streak = excluded.current_streak,
                best_streak = excluded.best_streak,
                total_depth_meters = excluded.total_depth_meters,
                games_played = excluded.games_played,
                last_played_day = excluded.last_played_day,
                unlocked_buddies_json = excluded.unlocked_buddies_json,
                updated_at = excluded.updated_at`,
        args: [
          user.id,
          nextStreak,
          nextBest,
          nextDepth,
          nextGames,
          dayKey,
          JSON.stringify(Array.from(buddySet)),
          nowIso,
        ],
      });
    }

    const newTotal = totalCount + 1;
    const [topRes, recentRes] = await Promise.all([
      db.execute({
        sql: `SELECT normalized_answer, MIN(raw_answer) AS sample, COUNT(*) AS cnt
              FROM dive_submissions
              WHERE prompt_id = ?
              GROUP BY normalized_answer
              ORDER BY cnt DESC, MAX(created_at) DESC
              LIMIT 5`,
        args: [prompt.id],
      }),
      db.execute({
        sql: `SELECT raw_answer, depth_meters, created_at
              FROM dive_submissions
              WHERE prompt_id = ?
              ORDER BY created_at DESC
              LIMIT 6`,
        args: [prompt.id],
      }),
    ]);

    const realCrowdTop = topRes.rows.map((r) => ({
      answer: String(r.sample || r.normalized_answer),
      count: Number(r.cnt ?? 0),
      percent: Math.max(1, Math.round((Number(r.cnt ?? 0) / newTotal) * 100)),
    }));

    const recentAnswers = recentRes.rows.map((r) => ({
      answer: String(r.raw_answer),
      depthMeters: Number(r.depth_meters ?? 0),
      createdAt: String(r.created_at),
    }));

    return jsonOk({
      ...scored,
      crowdTop: realCrowdTop,
      recentAnswers,
      newlyUnlockedBuddies,
      crowdTotal: newTotal,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`dive-q:${ip}`, RATE_LIMITS.message);

    const data = createQuestionSchema.parse(await req.json());
    const safety = screenContentForSafety(`${data.question} ${data.hint || ''}`);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Keep questions fun and safe — no illegal or harmful content.');
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const handle = user
      ? `@${user.username}`
      : data.authorHandle
      ? data.authorHandle.startsWith('@')
        ? data.authorHandle
        : `@${data.authorHandle}`
      : `@human_${Math.floor(100 + Math.random() * 899)}`;

    const id = newId('dq');
    const nowIso = new Date().toISOString();
    const hint = data.hint?.trim() || 'Avoid obvious answers — go as weird & rare as possible!';

    await db.execute({
      sql: `INSERT INTO dive_questions (id, user_id, author_handle, category, question, hint, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'active', ?)`,
      args: [id, user?.id ?? null, handle, data.category, data.question, hint, nowIso],
    });

    return jsonOk(
      {
        id,
        packId: 'community',
        category: data.category,
        question: data.question,
        hint,
        timeLimitSec: 30,
        authorHandle: handle,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
