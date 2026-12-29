import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { hmacSha256Hex, safeCompareHex } from '../crypto';
import { newId } from '../ids';
import { getCommissionRateBps } from '../settings';
import { ApiError } from '../http';
import { createNotification } from '../notifications';
import { logAudit } from '../audit';

export type PaymentProviderName = 'mock' | 'razorpay' | 'stripe';

export type TransactionStatus =
  | 'created'
  | 'pending_payment'
  | 'authorized'
  | 'paid'
  | 'completion_pending'
  | 'settled'
  | 'refund_requested'
  | 'refunded'
  | 'partially_refunded'
  | 'cancelled'
  | 'failed'
  | 'disputed';

const ALLOWED_TX_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  created: ['pending_payment', 'paid', 'failed', 'cancelled'],
  pending_payment: ['authorized', 'paid', 'failed', 'cancelled'],
  authorized: ['paid', 'cancelled', 'failed'],
  paid: ['completion_pending', 'settled', 'refund_requested', 'refunded', 'partially_refunded', 'disputed', 'cancelled'],
  completion_pending: ['settled', 'disputed', 'refund_requested', 'refunded', 'partially_refunded'],
  settled: ['refund_requested', 'refunded', 'partially_refunded', 'disputed'],
  refund_requested: ['refunded', 'partially_refunded', 'paid', 'settled', 'disputed'],
  refunded: [],
  partially_refunded: ['refunded'],
  cancelled: [],
  failed: ['pending_payment', 'cancelled'],
  disputed: ['settled', 'refunded', 'partially_refunded'],
};

export function canTransitionTransaction(from: TransactionStatus, to: TransactionStatus): boolean {
  return ALLOWED_TX_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getActivePaymentProviderName(): PaymentProviderName {
  const configured = (process.env.PAYMENT_PROVIDER || 'mock').toLowerCase();
  if (configured === 'razorpay' && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return 'razorpay';
  }
  if (configured === 'stripe' && process.env.STRIPE_SECRET_KEY) {
    return 'stripe';
  }
  return 'mock';
}

export function getWebhookSecret(provider: PaymentProviderName): string {
  if (provider === 'razorpay') return process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (provider === 'stripe') return process.env.STRIPE_WEBHOOK_SECRET || '';
  return process.env.PAYMENT_WEBHOOK_SECRET || 'dev-webhook-secret-change-in-production';
}

export function calculateCommission(grossAmountMinor: number, commissionRateBps: number): {
  grossAmountMinor: number;
  commissionRateBps: number;
  commissionAmountMinor: number;
  netAmountMinor: number;
} {
  const commissionAmountMinor = Math.round((grossAmountMinor * commissionRateBps) / 10000);
  const netAmountMinor = Math.max(0, grossAmountMinor - commissionAmountMinor);
  return {
    grossAmountMinor,
    commissionRateBps,
    commissionAmountMinor,
    netAmountMinor,
  };
}

export function signWebhookPayload(provider: PaymentProviderName, rawBody: string): string {
  const secret = getWebhookSecret(provider);
  return hmacSha256Hex(secret, rawBody);
}

export function verifyWebhookSignature(
  provider: PaymentProviderName,
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = getWebhookSecret(provider);
  if (!secret || !signatureHeader) return false;

  if (provider === 'stripe') {
    // Stripe header format: t=timestamp,v1=sig
    const parts = Object.fromEntries(signatureHeader.split(',').map((kv) => kv.split('=')));
    if (!parts.t || !parts.v1) return false;
    const expected = hmacSha256Hex(secret, `${parts.t}.${rawBody}`);
    return safeCompareHex(expected, parts.v1);
  }

  const expected = hmacSha256Hex(secret, rawBody);
  return safeCompareHex(expected, signatureHeader);
}

export async function createOrderForTask(input: {
  taskId: string;
  assignmentId: string | null;
  payerId: string;
  payeeId: string;
  grossAmountMinor: number;
  currency: string;
  idempotencyKey: string;
}): Promise<{
  transactionId: string;
  provider: PaymentProviderName;
  providerOrderId: string;
  status: TransactionStatus;
  grossAmountMinor: number;
  commissionRateBps: number;
  commissionAmountMinor: number;
  netAmountMinor: number;
  currency: string;
  sandboxMode: boolean;
}> {
  await ensureMigrated();
  const db = getDb();

  // Idempotency check
  const existing = await db.execute({
    sql: `SELECT * FROM transactions WHERE idempotency_key = ? LIMIT 1`,
    args: [input.idempotencyKey],
  });
  if (existing.rows[0]) {
    const r = existing.rows[0];
    return {
      transactionId: String(r.id),
      provider: String(r.provider) as PaymentProviderName,
      providerOrderId: String(r.provider_order_id),
      status: String(r.status) as TransactionStatus,
      grossAmountMinor: Number(r.gross_amount_minor),
      commissionRateBps: Number(r.commission_rate_bps),
      commissionAmountMinor: Number(r.commission_amount_minor),
      netAmountMinor: Number(r.net_amount_minor),
      currency: String(r.currency),
      sandboxMode: String(r.provider) === 'mock',
    };
  }

  const provider = getActivePaymentProviderName();
  const commissionRateBps = await getCommissionRateBps();
  const amounts = calculateCommission(input.grossAmountMinor, commissionRateBps);
  const transactionId = newId('tx');
  let providerOrderId = `mock_order_${newId().slice(0, 18)}`;

  if (provider === 'razorpay') {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amounts.grossAmountMinor,
        currency: input.currency,
        receipt: transactionId,
        notes: { taskId: input.taskId, payerId: input.payerId, payeeId: input.payeeId },
      }),
    });
    if (!res.ok) {
      throw new ApiError(502, 'PAYMENT_PROVIDER_ERROR', 'Failed to create Razorpay order.');
    }
    const order = (await res.json()) as { id: string };
    providerOrderId = order.id;
  } else if (provider === 'stripe') {
    const form = new URLSearchParams({
      amount: String(amounts.grossAmountMinor),
      currency: input.currency.toLowerCase(),
      'metadata[transactionId]': transactionId,
      'metadata[taskId]': input.taskId,
    });
    const res = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!res.ok) {
      throw new ApiError(502, 'PAYMENT_PROVIDER_ERROR', 'Failed to create Stripe payment intent.');
    }
    const intent = (await res.json()) as { id: string };
    providerOrderId = intent.id;
  }

  const now = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO transactions
          (id, task_id, assignment_id, payer_id, payee_id, provider, provider_order_id,
           gross_amount_minor, commission_rate_bps, commission_amount_minor, net_amount_minor,
           currency, status, idempotency_key, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_payment', ?, ?, ?)`,
    args: [
      transactionId,
      input.taskId,
      input.assignmentId,
      input.payerId,
      input.payeeId,
      provider,
      providerOrderId,
      amounts.grossAmountMinor,
      amounts.commissionRateBps,
      amounts.commissionAmountMinor,
      amounts.netAmountMinor,
      input.currency,
      input.idempotencyKey,
      now,
      now,
    ],
  });

  await logAudit({
    actorId: input.payerId,
    actorRole: 'user',
    action: 'payment.order_created',
    entityType: 'transaction',
    entityId: transactionId,
    metadata: { provider, providerOrderId, grossAmountMinor: amounts.grossAmountMinor, currency: input.currency },
  });

  return {
    transactionId,
    provider,
    providerOrderId,
    status: 'pending_payment',
    ...amounts,
    currency: input.currency,
    sandboxMode: provider === 'mock',
  };
}

export async function processVerifiedPaymentWebhook(input: {
  provider: PaymentProviderName;
  providerEventId: string;
  eventType: 'payment.captured' | 'payment.failed' | 'payment.refunded' | 'payment.authorized';
  providerOrderId: string;
  providerPaymentId?: string | null;
  signatureVerified: boolean;
  rawPayload: string;
}): Promise<{ processed: boolean; duplicate?: boolean; transactionId?: string; newStatus?: TransactionStatus }> {
  await ensureMigrated();
  if (!input.signatureVerified) {
    throw new ApiError(401, 'INVALID_SIGNATURE', 'Webhook signature verification failed.');
  }

  const db = getDb();
  const now = new Date().toISOString();

  // Replay protection
  const dup = await db.execute({
    sql: `SELECT id FROM payment_events WHERE provider_event_id = ? LIMIT 1`,
    args: [input.providerEventId],
  });
  if (dup.rows[0]) {
    return { processed: false, duplicate: true };
  }

  const txRes = await db.execute({
    sql: `SELECT * FROM transactions WHERE provider_order_id = ? LIMIT 1`,
    args: [input.providerOrderId],
  });
  const tx = txRes.rows[0];
  const eventId = newId('pevt');

  await db.execute({
    sql: `INSERT INTO payment_events
          (id, transaction_id, provider, provider_event_id, event_type, signature_verified, payload_json, processed_at, created_at)
          VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    args: [
      eventId,
      tx ? String(tx.id) : null,
      input.provider,
      input.providerEventId,
      input.eventType,
      input.rawPayload,
      tx ? now : null,
      now,
    ],
  });

  if (!tx) {
    return { processed: false };
  }

  const txId = String(tx.id);
  const currentStatus = String(tx.status) as TransactionStatus;
  let targetStatus: TransactionStatus | null = null;
  if (input.eventType === 'payment.authorized') targetStatus = 'authorized';
  if (input.eventType === 'payment.captured') targetStatus = 'paid';
  if (input.eventType === 'payment.failed') targetStatus = 'failed';
  if (input.eventType === 'payment.refunded') targetStatus = 'refunded';

  if (!targetStatus || !canTransitionTransaction(currentStatus, targetStatus)) {
    return { processed: true, transactionId: txId, newStatus: currentStatus };
  }

  await db.execute({
    sql: `UPDATE transactions
          SET status = ?,
              provider_payment_id = COALESCE(?, provider_payment_id),
              paid_at = CASE WHEN ? = 'paid' THEN COALESCE(paid_at, ?) ELSE paid_at END,
              refunded_at = CASE WHEN ? = 'refunded' THEN COALESCE(refunded_at, ?) ELSE refunded_at END,
              updated_at = ?
          WHERE id = ?`,
    args: [
      targetStatus,
      input.providerPaymentId ?? null,
      targetStatus,
      now,
      targetStatus,
      now,
      now,
      txId,
    ],
  });

  const payerId = String(tx.payer_id);
  const payeeId = String(tx.payee_id);
  const taskId = String(tx.task_id);

  if (targetStatus === 'paid') {
    await createNotification({
      userId: payeeId,
      type: 'payment_update',
      title: 'Payment confirmed for your task',
      body: 'The creator completed payment verification in the platform tracker. Finish the task to settle!',
      linkUrl: `/tasks/${taskId}`,
    });
    await createNotification({
      userId: payerId,
      type: 'payment_update',
      title: 'Payment recorded',
      body: 'Your payment has been confirmed via verified webhook. Funds are tracked until task completion.',
      linkUrl: `/dashboard?tab=transactions`,
    });
  } else if (targetStatus === 'refunded') {
    await createNotification({
      userId: payerId,
      type: 'payment_update',
      title: 'Refund processed',
      body: 'Your transaction has been marked as refunded.',
      linkUrl: `/dashboard?tab=transactions`,
    });
  } else if (targetStatus === 'failed') {
    await createNotification({
      userId: payerId,
      type: 'payment_update',
      title: 'Payment failed',
      body: 'We could not confirm your payment. You can retry from your dashboard.',
      linkUrl: `/dashboard?tab=transactions`,
    });
  }

  await logAudit({
    actorId: null,
    actorRole: `webhook:${input.provider}`,
    action: `payment.${input.eventType}`,
    entityType: 'transaction',
    entityId: txId,
    metadata: { from: currentStatus, to: targetStatus, providerEventId: input.providerEventId },
  });

  return { processed: true, transactionId: txId, newStatus: targetStatus };
}

/**
 * Issues a real refund via Razorpay / Stripe API (or completes immediately in mock sandbox),
 * transitions the transaction to `refunded`, notifies the payer, and logs an audit entry.
 */
export async function issueProviderRefund(input: {
  transactionId: string;
  reason: string;
  actorId: string | null;
  actorRole: string;
  ipAddress?: string | null;
}): Promise<{ status: TransactionStatus; providerRefundId: string | null }> {
  await ensureMigrated();
  const db = getDb();

  const res = await db.execute({
    sql: `SELECT * FROM transactions WHERE id = ? LIMIT 1`,
    args: [input.transactionId],
  });
  const tx = res.rows[0];
  if (!tx) throw new ApiError(404, 'NOT_FOUND', 'Transaction not found.');

  const from = String(tx.status) as TransactionStatus;
  if (!canTransitionTransaction(from, 'refunded')) {
    throw new ApiError(400, 'INVALID_TRANSITION', `Cannot refund transaction in status ${from}.`);
  }

  const provider = String(tx.provider) as PaymentProviderName;
  const providerPaymentId = tx.provider_payment_id ? String(tx.provider_payment_id) : null;
  let providerRefundId: string | null = null;

  if (provider === 'razorpay' && providerPaymentId && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const rzpRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(providerPaymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Number(tx.gross_amount_minor),
        speed: 'normal',
        notes: { transactionId: input.transactionId, reason: input.reason || 'Unfulfilled task refund' },
      }),
    });
    if (!rzpRes.ok) {
      throw new ApiError(502, 'REFUND_PROVIDER_ERROR', 'Razorpay refund API rejected the request.');
    }
    const rzpJson = (await rzpRes.json()) as { id?: string };
    providerRefundId = rzpJson.id || null;
  } else if (provider === 'stripe' && providerPaymentId && process.env.STRIPE_SECRET_KEY) {
    const form = new URLSearchParams({
      payment_intent: providerPaymentId,
      reason: 'requested_by_customer',
    });
    const stRes = await fetch('https://api.stripe.com/v1/refunds', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!stRes.ok) {
      throw new ApiError(502, 'REFUND_PROVIDER_ERROR', 'Stripe refund API rejected the request.');
    }
    const stJson = (await stRes.json()) as { id?: string };
    providerRefundId = stJson.id || null;
  } else {
    providerRefundId = `mock_rfnd_${newId().slice(0, 14)}`;
  }

  const nowIso = new Date().toISOString();
  await db.execute({
    sql: `UPDATE transactions
          SET status = 'refunded',
              cancellation_reason = ?,
              refunded_at = ?,
              updated_at = ?
          WHERE id = ?`,
    args: [input.reason || 'Refunded', nowIso, nowIso, input.transactionId],
  });

  await createNotification({
    userId: String(tx.payer_id),
    type: 'payment_update',
    title: 'Refund issued for your bounty',
    body: 'Your refund has been initiated back to your original payment method (5–7 business days).',
    linkUrl: '/dashboard?tab=transactions',
  });

  await logAudit({
    actorId: input.actorId,
    actorRole: input.actorRole,
    action: 'payment.refund_issued',
    entityType: 'transaction',
    entityId: input.transactionId,
    ipAddress: input.ipAddress ?? null,
    metadata: { from, to: 'refunded', provider, providerRefundId, reason: input.reason },
  });

  return { status: 'refunded', providerRefundId };
}
