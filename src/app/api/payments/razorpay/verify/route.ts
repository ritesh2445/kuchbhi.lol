import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { hmacSha256Hex, safeCompareHex } from '@/lib/crypto';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { logAudit } from '@/lib/audit';

const verifySchema = z.object({
  purchaseId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`rzp-verify:${ip}`, RATE_LIMITS.payment);

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      throw new ApiError(503, 'RAZORPAY_NOT_CONFIGURED', 'Razorpay secret is not configured on this server.');
    }

    const data = verifySchema.parse(await req.json());
    const expected = hmacSha256Hex(secret, `${data.razorpayOrderId}|${data.razorpayPaymentId}`);
    if (!safeCompareHex(expected, data.razorpaySignature)) {
      throw new ApiError(401, 'INVALID_SIGNATURE', 'Razorpay payment signature verification failed.');
    }

    await ensureMigrated();
    const db = getDb();
    const nowIso = new Date().toISOString();

    const purRes = await db.execute({
      sql: `SELECT * FROM store_purchases WHERE id = ? LIMIT 1`,
      args: [data.purchaseId],
    });
    const pur = purRes.rows[0];
    if (!pur) {
      throw new ApiError(404, 'PURCHASE_NOT_FOUND', 'Store purchase not found.');
    }

    if (String(pur.status) !== 'paid') {
      await db.execute({
        sql: `UPDATE store_purchases SET status = 'paid' WHERE id = ?`,
        args: [data.purchaseId],
      });

      const sku = String(pur.sku);
      const userId = pur.user_id ? String(pur.user_id) : null;
      const taskId = pur.target_task_id ? String(pur.target_task_id) : null;

      if (taskId && (sku.startsWith('boost_') || sku.startsWith('priority_drop_'))) {
        const tier = sku === 'priority_drop_2' ? 2 : sku === 'priority_drop_1' ? 1 : 2;
        const stars = sku === 'priority_drop_2' ? 100 : sku === 'priority_drop_1' ? 50 : 50;
        await db.execute({
          sql: `UPDATE tasks SET is_featured = 1, priority_tier = MAX(priority_tier, ?), stars_reward = MAX(stars_reward, ?), updated_at = ? WHERE id = ?`,
          args: [tier, stars, nowIso, taskId],
        });
      }
      if (sku === 'streak_freeze_2x' && userId) {
        await db.execute({
          sql: `INSERT INTO dive_profiles (user_id, streak_freezes, updated_at)
                VALUES (?, 2, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                  streak_freezes = dive_profiles.streak_freezes + 2,
                  updated_at = excluded.updated_at`,
          args: [userId, nowIso],
        });
      }
      if (sku === 'ajeeb_pass_monthly' && userId) {
        await db.execute({
          sql: `UPDATE user_profiles SET reputation_score = reputation_score + 50, updated_at = ? WHERE user_id = ?`,
          args: [nowIso, userId],
        });
      }

      await logAudit({
        actorId: userId,
        actorRole: userId ? 'user' : 'guest',
        action: 'razorpay.store_verified',
        entityType: 'store_purchase',
        entityId: data.purchaseId,
        ipAddress: ip,
        metadata: {
          sku,
          razorpayOrderId: data.razorpayOrderId,
          razorpayPaymentId: data.razorpayPaymentId,
        },
      });
    }

    return jsonOk({ verified: true, purchaseId: data.purchaseId, status: 'paid' });
  } catch (err) {
    return jsonError(err);
  }
}
