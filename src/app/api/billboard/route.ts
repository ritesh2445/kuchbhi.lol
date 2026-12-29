import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { getActivePaymentProviderName } from '@/lib/payments';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { logAudit } from '@/lib/audit';
import { BILLBOARD_PRICES } from '@/lib/store';

const createBillboardSchema = z.object({
  handle: z.string().trim().min(2, 'Add a @handle or name.').max(28),
  message: z.string().trim().min(5, 'Write a punchy shoutout (5+ chars).').max(140),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('USD'),
  linkUrl: z
    .string()
    .trim()
    .url('Enter a valid https:// URL')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'Only http/https links allowed.')
    .optional()
    .or(z.literal('')),
  mediaUrl: z
    .string()
    .trim()
    .max(600)
    .refine(
      (u) => !u || u.startsWith('https://') || u.startsWith('http://') || u.startsWith('/api/uploads/'),
      'Only valid image/video URLs allowed.'
    )
    .optional()
    .or(z.literal('')),
  mediaType: z.enum(['none', 'image', 'video']).optional().default('none'),
});

export async function GET() {
  try {
    await ensureMigrated();
    const db = getDb();
    const nowIso = new Date().toISOString();

    const res = await db.execute({
      sql: `SELECT * FROM billboard_shoutouts
            WHERE status = 'active' AND expires_at > ?
            ORDER BY created_at DESC LIMIT 8`,
      args: [nowIso],
    });

    return jsonOkCached({
      prices: BILLBOARD_PRICES,
      sandboxMode: getActivePaymentProviderName() === 'mock',
      shoutouts: res.rows.map((r) => ({
        id: String(r.id),
        handle: String(r.handle),
        message: String(r.message),
        linkUrl: r.link_url ? String(r.link_url) : null,
        mediaUrl: r.media_url ? String(r.media_url) : null,
        mediaType: String(r.media_type || 'none') as 'none' | 'image' | 'video',
        amountMinor: Number(r.amount_minor ?? BILLBOARD_PRICES.USD),
        currency: String(r.currency ?? 'USD'),
        expiresAt: String(r.expires_at),
        createdAt: String(r.created_at),
      })),
    }, 15, 60);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`billboard:${ip}`, RATE_LIMITS.payment);

    const data = createBillboardSchema.parse(await req.json());
    const safety = screenContentForSafety(`${data.handle} ${data.message}`);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Shoutout violates Ajeeb safety guidelines.');
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const provider = getActivePaymentProviderName();
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const handle = data.handle.startsWith('@') ? data.handle : `@${data.handle}`;
    const id = newId('blb');
    const purchaseId = newId('pur');
    const status = provider === 'mock' ? 'active' : 'pending';
    const currency = data.currency;
    const amountMinor = BILLBOARD_PRICES[currency] ?? BILLBOARD_PRICES.USD;

    const mediaUrl = data.mediaUrl?.trim() || null;
    const mediaType = mediaUrl ? (data.mediaType === 'none' ? 'image' : data.mediaType) : 'none';

    await db.execute({
      sql: `INSERT INTO billboard_shoutouts
            (id, user_id, handle, message, link_url, media_url, media_type, amount_minor, currency, provider, status, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        user?.id ?? null,
        handle,
        data.message,
        data.linkUrl || null,
        mediaUrl,
        mediaType,
        amountMinor,
        currency,
        provider,
        status,
        expiresAt,
        nowIso,
      ],
    });

    await db.execute({
      sql: `INSERT INTO store_purchases
            (id, user_id, sku, amount_minor, currency, provider, status, metadata_json, expires_at, created_at)
            VALUES (?, ?, 'billboard_takeover_24h', ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        purchaseId,
        user?.id ?? null,
        amountMinor,
        currency,
        provider,
        provider === 'mock' ? 'paid' : 'pending',
        JSON.stringify({ billboardId: id, handle }),
        expiresAt,
        nowIso,
      ],
    });

    await logAudit({
      actorId: user?.id ?? null,
      actorRole: user?.role ?? 'guest',
      action: 'billboard.takeover',
      entityType: 'billboard_shoutout',
      entityId: id,
      ipAddress: ip,
      metadata: { handle, amountMinor, currency, provider },
    });

    return jsonOk(
      {
        id,
        handle,
        message: data.message,
        linkUrl: data.linkUrl || null,
        mediaUrl,
        mediaType,
        amountMinor,
        currency,
        status,
        sandboxMode: provider === 'mock',
        expiresAt,
        createdAt: nowIso,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
