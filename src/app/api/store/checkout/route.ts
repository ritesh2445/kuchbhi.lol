import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { getProductAmountMinor, getStoreProduct, STORE_PRODUCTS } from '@/lib/store';
import type { SupportedCurrency } from '@/lib/geo';
import { getActivePaymentProviderName } from '@/lib/payments';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { logAudit } from '@/lib/audit';

const checkoutSchema = z.object({
  sku: z.string().min(1),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('USD'),
  taskId: z.string().optional().nullable(),
  guestKey: z.string().max(80).optional(),
});

export async function GET() {
  try {
    await ensureMigrated();
    const user = await getCurrentUser();
    const db = getDb();
    let ownedSkus: string[] = [];

    if (user) {
      const res = await db.execute({
        sql: `SELECT sku FROM store_purchases
              WHERE user_id = ? AND status = 'paid' AND (expires_at IS NULL OR expires_at > ?)`,
        args: [user.id, new Date().toISOString()],
      });
      ownedSkus = res.rows.map((r) => String(r.sku));
    }

    return jsonOk({
      products: STORE_PRODUCTS,
      ownedSkus,
      paymentProvider: getActivePaymentProviderName(),
      sandboxMode: getActivePaymentProviderName() === 'mock',
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`store:${ip}`, RATE_LIMITS.payment);

    const data = checkoutSchema.parse(await req.json());
    const product = getStoreProduct(data.sku);
    if (!product) {
      throw new ApiError(404, 'UNKNOWN_SKU', 'That item does not exist in the Ajeeb Store.');
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const provider = getActivePaymentProviderName();
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt =
      product.billing === 'monthly'
        ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const purchaseId = newId('pur');

    // In sandbox mock mode, grant entitlement immediately so users can test every monetization flow end-to-end.
    // When live Razorpay/Stripe is configured, mark pending until webhook confirmation.
    const status = provider === 'mock' ? 'paid' : 'pending';
    const currency: SupportedCurrency = data.currency;
    const amountMinor = getProductAmountMinor(product, currency);
    let razorpayOrderId: string | null = null;
    let razorpayKeyId: string | null = null;

    if (provider === 'razorpay' && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
      const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountMinor,
          currency,
          receipt: purchaseId,
          notes: { sku: product.sku, purchaseId, userId: user?.id ?? 'guest' },
        }),
      });
      if (!rzpRes.ok) {
        throw new ApiError(502, 'PAYMENT_PROVIDER_ERROR', 'Failed to create Razorpay checkout order.');
      }
      const order = (await rzpRes.json()) as { id: string };
      razorpayOrderId = order.id;
      razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    }

    await db.execute({
      sql: `INSERT INTO store_purchases
            (id, user_id, guest_key, sku, target_task_id, amount_minor, currency, provider, status, metadata_json, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        purchaseId,
        user?.id ?? null,
        data.guestKey ?? null,
        product.sku,
        data.taskId ?? null,
        amountMinor,
        currency,
        provider,
        status,
        JSON.stringify({ name: product.name, billing: product.billing }),
        expiresAt,
        nowIso,
      ],
    });

    // Apply immediate entitlements for sandbox paid purchases
    if (status === 'paid') {
      if (data.taskId && (product.sku.startsWith('boost_') || product.sku.startsWith('priority_drop_'))) {
        const tier = product.sku === 'priority_drop_2' ? 2 : product.sku === 'priority_drop_1' ? 1 : 2;
        const stars = product.sku === 'priority_drop_2' ? 100 : product.sku === 'priority_drop_1' ? 50 : 50;
        await db.execute({
          sql: `UPDATE tasks SET is_featured = 1, priority_tier = MAX(priority_tier, ?), stars_reward = MAX(stars_reward, ?), updated_at = ? WHERE id = ?`,
          args: [tier, stars, nowIso, data.taskId],
        });
      }
      if (product.sku === 'streak_freeze_2x' && user) {
        await db.execute({
          sql: `INSERT INTO dive_profiles (user_id, streak_freezes, updated_at)
                VALUES (?, 2, ?)
                ON CONFLICT(user_id) DO UPDATE SET
                  streak_freezes = dive_profiles.streak_freezes + 2,
                  updated_at = excluded.updated_at`,
          args: [user.id, nowIso],
        });
      }
      if (product.sku === 'ajeeb_pass_monthly' && user) {
        await db.execute({
          sql: `UPDATE user_profiles SET reputation_score = reputation_score + 50, updated_at = ? WHERE user_id = ?`,
          args: [nowIso, user.id],
        });
      }
    }

    await logAudit({
      actorId: user?.id ?? null,
      actorRole: user?.role ?? 'guest',
      action: 'store.checkout',
      entityType: 'store_purchase',
      entityId: purchaseId,
      ipAddress: ip,
      metadata: { sku: product.sku, amountMinor: product.priceMinor, provider, status, taskId: data.taskId ?? null },
    });

    return jsonOk(
      {
        purchaseId,
        sku: product.sku,
        name: product.name,
        status,
        amountMinor,
        currency,
        razorpayOrderId,
        razorpayKeyId,
        sandboxMode: provider === 'mock',
        expiresAt,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
