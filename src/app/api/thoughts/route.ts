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

const STARTER_THOUGHTS = [
  {
    id: 'wth_seed_1',
    authorHandle: '@chai_goblin',
    body: 'If you pay someone ₹199 to hype you up before an interview like a WWE announcer, is that therapy or capitalism?',
    moodTag: 'Shower Thought',
    color: '#C8FF00',
    fire: 19,
    skull: 34,
    squid: 12,
  },
  {
    id: 'wth_seed_2',
    authorHandle: '@bandra_baddie',
    body: 'Unpopular opinion: iced filter coffee beats ₹450 fancy matcha every single day of the week.',
    moodTag: 'Hot Take',
    color: '#FF2E93',
    fire: 41,
    skull: 8,
    squid: 15,
  },
  {
    id: 'wth_seed_3',
    authorHandle: '@pigeon_ceo',
    body: 'I pressed the DO NOT PRESS button 37 times and my phone turned upside down during a Zoom call. 10/10.',
    moodTag: '2AM Confession',
    color: '#00D4FF',
    fire: 27,
    skull: 52,
    squid: 29,
  },
  {
    id: 'wth_seed_4',
    authorHandle: '@midnight_coder',
    body: 'Someone should post a ₹500 bounty for a stranger to brutally organize their 4,000 phone screenshots.',
    moodTag: 'Unhinged Idea',
    color: '#FFB800',
    fire: 33,
    skull: 19,
    squid: 22,
  },
  {
    id: 'wth_seed_5',
    authorHandle: '@delulu_queen',
    body: 'Super Baddie Mode + 100% delusion is my entire Q1 business strategy.',
    moodTag: 'Baddie Energy',
    color: '#8B5CF6',
    fire: 48,
    skull: 14,
    squid: 31,
  },
  {
    id: 'wth_seed_6',
    authorHandle: '@samosa_cartel',
    body: 'The pigeon sitting outside my metro station definitely knows my PIN code.',
    moodTag: 'Shower Thought',
    color: '#FF4D1F',
    fire: 15,
    skull: 44,
    squid: 26,
  },
];

async function ensureStarterThoughts() {
  const db = getDb();
  const cnt = await db.execute({ sql: `SELECT COUNT(*) AS c FROM wall_thoughts`, args: [] });
  if (Number(cnt.rows[0]?.c ?? 0) > 0) return;
  const now = Date.now();
  for (let i = 0; i < STARTER_THOUGHTS.length; i++) {
    const t = STARTER_THOUGHTS[i]!;
    await db.execute({
      sql: `INSERT OR IGNORE INTO wall_thoughts
            (id, user_id, author_handle, body, mood_tag, color, reactions_fire, reactions_skull, reactions_squid, created_at)
            VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        t.id,
        t.authorHandle,
        t.body,
        t.moodTag,
        t.color,
        t.fire,
        t.skull,
        t.squid,
        new Date(now - i * 3600_000).toISOString(),
      ],
    });
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    await ensureStarterThoughts();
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
