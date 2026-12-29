import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { MEME_CROWN_PRICES } from '@/lib/store';

const createMemeSchema = z.object({
  authorHandle: z.string().trim().min(2).max(28).optional(),
  templateId: z.enum(['delulu', 'brainrot', 'redflag', 'mainchar', 'unpopular', 'roast']).default('delulu'),
  topText: z.string().trim().min(3, 'Add a punchy headline (3+ chars).').max(120),
  bottomText: z.string().trim().max(140).optional().default(''),
  bgColor: z.enum(['#C8FF00', '#FF2E93', '#00D4FF', '#FFB800', '#8B5CF6', '#FF4D1F']).default('#C8FF00'),
  isCrowned: z.boolean().optional().default(false),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('USD'),
});

const voteMemeSchema = z.object({
  id: z.string().min(1),
  vote: z.enum(['fire', 'skull']),
});

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    const db = getDb();
    const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get('limit') || 18), 1), 40);
    const offset = Math.max(Number(req.nextUrl.searchParams.get('offset') || 0), 0);

    const [rowsRes, countRes] = await Promise.all([
      db.execute({
        sql: `SELECT * FROM memes ORDER BY is_crowned DESC, votes_fire DESC, created_at DESC LIMIT ? OFFSET ?`,
        args: [limit, offset],
      }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM memes`, args: [] }),
    ]);

    const total = Number(countRes.rows[0]?.cnt ?? 0);
    return jsonOkCached(
      {
        memes: rowsRes.rows.map((r) => ({
          id: String(r.id),
          authorHandle: String(r.author_handle),
          templateId: String(r.template_id),
          topText: String(r.top_text),
          bottomText: String(r.bottom_text ?? ''),
          bgColor: String(r.bg_color),
          isCrowned: Number(r.is_crowned ?? 0) === 1,
          fire: Number(r.votes_fire ?? 0),
          skull: Number(r.votes_skull ?? 0),
          createdAt: String(r.created_at),
        })),
        total,
        hasMore: offset + rowsRes.rows.length < total,
      },
      15,
      60
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    enforceRateLimit(`meme:${getClientIp(req)}`, RATE_LIMITS.message);
    const data = createMemeSchema.parse(await req.json());

    const safety = screenContentForSafety(`${data.topText} ${data.bottomText}`);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Keep memes wild and funny — not hateful or harmful.');
    }

    await ensureMigrated();
    const user = await getCurrentUser();
    const handle = user
      ? `@${user.username}`
      : data.authorHandle
      ? data.authorHandle.startsWith('@')
        ? data.authorHandle
        : `@${data.authorHandle}`
      : `@memelord_${Math.floor(100 + Math.random() * 899)}`;

    const id = newId('mem');
    const nowIso = new Date().toISOString();
    const db = getDb();
    const isCrowned = data.isCrowned ? 1 : 0;

    await db.execute({
      sql: `INSERT INTO memes (id, user_id, author_handle, template_id, top_text, bottom_text, bg_color, is_crowned, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, user?.id ?? null, handle, data.templateId, data.topText, data.bottomText, data.bgColor, isCrowned, nowIso],
    });

    if (isCrowned === 1) {
      const amountMinor = MEME_CROWN_PRICES[data.currency] ?? MEME_CROWN_PRICES.USD;
      await db.execute({
        sql: `INSERT INTO store_purchases (id, user_id, sku, amount_minor, currency, provider, status, metadata_json, created_at)
              VALUES (?, ?, 'meme_crown_24h', ?, ?, 'mock', 'paid', ?, ?)`,
        args: [newId('pur'), user?.id ?? null, amountMinor, data.currency, JSON.stringify({ memeId: id, handle }), nowIso],
      });
    }

    return jsonOk(
      {
        id,
        authorHandle: handle,
        templateId: data.templateId,
        topText: data.topText,
        bottomText: data.bottomText,
        bgColor: data.bgColor,
        isCrowned: isCrowned === 1,
        fire: 0,
        skull: 0,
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
    enforceRateLimit(`meme-vote:${getClientIp(req)}`, RATE_LIMITS.general);
    const data = voteMemeSchema.parse(await req.json());
    await ensureMigrated();
    const db = getDb();
    const col = data.vote === 'fire' ? 'votes_fire' : 'votes_skull';
    await db.execute({
      sql: `UPDATE memes SET ${col} = ${col} + 1 WHERE id = ?`,
      args: [data.id],
    });
    return jsonOk({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
