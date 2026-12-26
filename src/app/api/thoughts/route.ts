import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { GOLDEN_PIN_PRICES } from '@/lib/store';

const createThoughtSchema = z.object({
  authorHandle: z.string().trim().min(2).max(28).optional(),
  body: z.string().trim().min(4, 'Drop at least 4 characters of chaos.').max(280),
  moodTag: z
    .enum(['Shower Thought', 'Hot Take', '2AM Confession', 'Unhinged Idea', 'Baddie Energy'])
    .default('Shower Thought'),
  color: z.enum(['#C8FF00', '#FF4D1F', '#00D4FF', '#FF2E93', '#FFB800', '#8B5CF6']).default('#C8FF00'),
  goldenVip: z.boolean().optional().default(false),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('USD'),
});

const reactThoughtSchema = z.object({
  id: z.string().min(1),
  reaction: z.enum(['fire', 'skull', 'squid']),
});

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    const db = getDb();
    const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get('limit') || 12), 1), 40);
    const offset = Math.max(Number(req.nextUrl.searchParams.get('offset') || 0), 0);

    const [rowsRes, countRes] = await Promise.all([
      db.execute({
        sql: `SELECT * FROM wall_thoughts ORDER BY is_golden_vip DESC, created_at DESC LIMIT ? OFFSET ?`,
        args: [limit, offset],
      }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM wall_thoughts`, args: [] }),
    ]);

    const total = Number(countRes.rows[0]?.cnt ?? 0);
    return jsonOkCached({
      thoughts: rowsRes.rows.map((r) => ({
        id: String(r.id),
        authorHandle: String(r.author_handle),
        body: String(r.body),
        moodTag: String(r.mood_tag),
        color: String(r.color),
        isGoldenVip: Number(r.is_golden_vip ?? 0) === 1,
        fire: Number(r.reactions_fire ?? 0),
        skull: Number(r.reactions_skull ?? 0),
        squid: Number(r.reactions_squid ?? 0),
        createdAt: String(r.created_at),
      })),
      total,
      hasMore: offset + rowsRes.rows.length < total,
    }, 15, 60);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    enforceRateLimit(`thought:${getClientIp(req)}`, RATE_LIMITS.message);
    const data = createThoughtSchema.parse(await req.json());

    const safety = screenContentForSafety(data.body);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Keep thoughts weird and fun — not harmful or illegal.');
    }

    await ensureMigrated();
    const user = await getCurrentUser();
    const handle = user
      ? `@${user.username}`
      : data.authorHandle
      ? (data.authorHandle.startsWith('@') ? data.authorHandle : `@${data.authorHandle}`)
      : `@anon_${Math.floor(100 + Math.random() * 899)}`;

    const id = newId('wth');
    const nowIso = new Date().toISOString();
    const db = getDb();
    const isGoldenVip = data.goldenVip ? 1 : 0;

    await db.execute({
      sql: `INSERT INTO wall_thoughts (id, user_id, author_handle, body, mood_tag, color, is_golden_vip, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, user?.id ?? null, handle, data.body, data.moodTag, data.color, isGoldenVip, nowIso],
    });

    if (isGoldenVip === 1) {
      const currency = data.currency;
      const amountMinor = GOLDEN_PIN_PRICES[currency] ?? GOLDEN_PIN_PRICES.USD;
      await db.execute({
        sql: `INSERT INTO store_purchases (id, user_id, sku, amount_minor, currency, provider, status, metadata_json, created_at)
              VALUES (?, ?, 'golden_wall_pin', ?, ?, 'mock', 'paid', ?, ?)`,
        args: [newId('pur'), user?.id ?? null, amountMinor, currency, JSON.stringify({ thoughtId: id, handle }), nowIso],
      });
    }

    return jsonOk(
      {
        id,
        authorHandle: handle,
        body: data.body,
        moodTag: data.moodTag,
        color: data.color,
        isGoldenVip: isGoldenVip === 1,
        fire: 0,
        skull: 0,
        squid: 0,
        createdAt: nowIso,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    enforceRateLimit(`thought-react:${getClientIp(req)}`, RATE_LIMITS.general);
    const data = reactThoughtSchema.parse(await req.json());
    await ensureMigrated();
    const db = getDb();
    const col =
      data.reaction === 'fire'
        ? 'reactions_fire'
        : data.reaction === 'skull'
        ? 'reactions_skull'
        : 'reactions_squid';

    await db.execute({
      sql: `UPDATE wall_thoughts SET ${col} = ${col} + 1 WHERE id = ?`,
      args: [data.id],
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
