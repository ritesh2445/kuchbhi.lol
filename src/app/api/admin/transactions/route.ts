import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { canTransitionTransaction, issueProviderRefund, type TransactionStatus } from '@/lib/payments';
import { logAudit } from '@/lib/audit';

const txActionSchema = z.object({
  transactionId: z.string().min(1),
  action: z.enum(['refund', 'mark_disputed', 'settle']),
  reason: z.string().trim().max(400).optional().default(''),
});

export async function GET() {
  try {
    await requireRole('support_agent');
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT tx.*, t.title AS task_title,
                   payer.username AS payer_username, payee.username AS payee_username
            FROM transactions tx
            JOIN tasks t ON t.id = tx.task_id
            JOIN user_profiles payer ON payer.user_id = tx.payer_id
            JOIN user_profiles payee ON payee.user_id = tx.payee_id
            ORDER BY tx.created_at DESC LIMIT 100`,
      args: [],
    });
    return jsonOk({
      transactions: res.rows.map((r) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        taskTitle: String(r.task_title),
        payerUsername: String(r.payer_username),
        payeeUsername: String(r.payee_username),
        provider: String(r.provider),
        providerOrderId: String(r.provider_order_id),
        grossAmountMinor: Number(r.gross_amount_minor),
        commissionAmountMinor: Number(r.commission_amount_minor),
        netAmountMinor: Number(r.net_amount_minor),
        currency: String(r.currency),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const actor = await requireRole('admin');
    const data = txActionSchema.parse(await req.json());
    const db = getDb();

    const res = await db.execute({ sql: `SELECT * FROM transactions WHERE id = ? LIMIT 1`, args: [data.transactionId] });
    const tx = res.rows[0];
    if (!tx) throw new ApiError(404, 'NOT_FOUND', 'Transaction not found.');

    if (data.action === 'refund') {
      const refunded = await issueProviderRefund({
        transactionId: data.transactionId,
        reason: data.reason || 'Admin-approved refund',
        actorId: actor.id,
        actorRole: actor.role,
        ipAddress: getClientIp(req),
      });
      return jsonOk(refunded);
    }

    const from = String(tx.status) as TransactionStatus;
    const to: TransactionStatus = data.action === 'mark_disputed' ? 'disputed' : 'settled';

    if (!canTransitionTransaction(from, to)) {
      throw new ApiError(400, 'INVALID_TRANSITION', `Cannot transition transaction from ${from} to ${to}.`);
    }

    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `UPDATE transactions
            SET status = ?,
                cancellation_reason = CASE WHEN ? <> '' THEN ? ELSE cancellation_reason END,
                refunded_at = CASE WHEN ? = 'refunded' THEN ? ELSE refunded_at END,
                settled_at = CASE WHEN ? = 'settled' THEN ? ELSE settled_at END,
                updated_at = ?
            WHERE id = ?`,
      args: [to, data.reason, data.reason, to, nowIso, to, nowIso, nowIso, data.transactionId],
    });

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: `admin.tx_${data.action}`,
      entityType: 'transaction',
      entityId: data.transactionId,
      ipAddress: getClientIp(req),
      metadata: { from, to, reason: data.reason },
    });

    return jsonOk({ status: to });
  } catch (err) {
    return jsonError(err);
  }
}
