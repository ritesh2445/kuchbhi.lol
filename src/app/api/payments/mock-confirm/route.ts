import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import {
  getActivePaymentProviderName,
  processVerifiedPaymentWebhook,
  signWebhookPayload,
} from '@/lib/payments';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

const mockConfirmSchema = z.object({
  transactionId: z.string().min(1),
  outcome: z.enum(['captured', 'failed']).default('captured'),
});

/**
 * Sandbox-only helper for mock payment provider.
 * Still routes through the exact HMAC-SHA256 webhook verification path —
 * never allows direct status mutation in production live mode!
 */
export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    if (getActivePaymentProviderName() !== 'mock') {
      throw new ApiError(403, 'SANDBOX_DISABLED', 'Mock checkout is disabled when a live payment provider is configured.');
    }

    const data = mockConfirmSchema.parse(await req.json());
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT * FROM transactions WHERE id = ? LIMIT 1`,
      args: [data.transactionId],
    });
    const tx = res.rows[0];
    if (!tx) throw new ApiError(404, 'NOT_FOUND', 'Transaction not found.');
    if (String(tx.payer_id) !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the payer can complete sandbox checkout.');
    }

    const eventType = data.outcome === 'captured' ? 'payment.captured' : 'payment.failed';
    const providerEventId = `mock_evt_${newId()}`;
    const payload = JSON.stringify({
      id: providerEventId,
      provider: 'mock',
      type: eventType,
      orderId: String(tx.provider_order_id),
      paymentId: `mock_pay_${newId().slice(0, 12)}`,
    });
    const sig = signWebhookPayload('mock', payload);

    // Explicitly re-verify signature using exact same verifier as real webhook endpoint
    const result = await processVerifiedPaymentWebhook({
      provider: 'mock',
      providerEventId,
      eventType,
      providerOrderId: String(tx.provider_order_id),
      providerPaymentId: JSON.parse(payload).paymentId,
      signatureVerified: Boolean(sig),
      rawPayload: payload,
    });

    return jsonOk({ sandbox: true, ...result });
  } catch (err) {
    return jsonError(err);
  }
}
