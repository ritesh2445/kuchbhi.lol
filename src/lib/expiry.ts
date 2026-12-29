import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { logAudit } from './audit';
import { createNotification } from './notifications';

export interface ExpiryCleanupResult {
  expiredTasks: number;
  expiredApplications: number;
  flaggedRefunds: number;
  ranAt: string;
}

/**
 * Seven-day public content lifecycle cleanup.
 * - Marks overdue `active` tasks as `expired`
 * - Marks `pending` applications on expired/cancelled/removed tasks as `expired`
 * - Sends creators an in-app notification
 * - Records an audit entry
 *
 * IMPORTANT: Never deletes users, transactions, payment_events, reviews,
 * disputes, moderation_actions, or audit_logs.
 */
export async function runExpiryCleanup(actor?: {
  id?: string | null;
  role?: string | null;
  ipAddress?: string | null;
}): Promise<ExpiryCleanupResult> {
  await ensureMigrated();
  const db = getDb();
  const nowIso = new Date().toISOString();

  const overdue = await db.execute({
    sql: `SELECT id, creator_id, title FROM tasks
          WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= ?`,
    args: [nowIso],
  });

  let expiredTasks = 0;
  for (const row of overdue.rows) {
    const taskId = String(row.id);
    const creatorId = String(row.creator_id);
    const title = String(row.title);

    const upd = await db.execute({
      sql: `UPDATE tasks SET status = 'expired', updated_at = ?
            WHERE id = ? AND status = 'active'`,
      args: [nowIso, taskId],
    });
    if (upd.rowsAffected > 0) {
      expiredTasks += 1;
      await createNotification({
        userId: creatorId,
        type: 'task_expired',
        title: 'Your 7-day task drop expired',
        body: `"${title}" has rotated out of public discovery. You can view it in your dashboard.`,
        linkUrl: `/dashboard?tab=my-tasks`,
        sendEmail: false,
      });
    }
  }

  const appRes = await db.execute({
    sql: `UPDATE task_applications
          SET status = 'expired', updated_at = ?
          WHERE status = 'pending'
            AND task_id IN (SELECT id FROM tasks WHERE status IN ('expired','cancelled','removed'))`,
    args: [nowIso],
  });
  const expiredApplications = appRes.rowsAffected;

  // Auto-flag paid/authorized transactions on expired or cancelled unfulfilled tasks for refund
  const unfulfilledPaid = await db.execute({
    sql: `SELECT tx.id, tx.payer_id, t.title
          FROM transactions tx
          JOIN tasks t ON t.id = tx.task_id
          LEFT JOIN task_assignments a ON a.id = tx.assignment_id
          WHERE tx.status IN ('paid', 'authorized')
            AND t.status IN ('expired', 'cancelled', 'removed')
            AND (a.status IS NULL OR a.status <> 'completed')`,
    args: [],
  });

  let flaggedRefunds = 0;
  for (const row of unfulfilledPaid.rows) {
    const txId = String(row.id);
    const payerId = String(row.payer_id);
    const title = String(row.title);
    const upd = await db.execute({
      sql: `UPDATE transactions
            SET status = 'refund_requested',
                cancellation_reason = 'Auto-flagged: 7-day task expired without completion',
                updated_at = ?
            WHERE id = ? AND status IN ('paid', 'authorized')`,
      args: [nowIso, txId],
    });
    if (upd.rowsAffected > 0) {
      flaggedRefunds += 1;
      await createNotification({
        userId: payerId,
        type: 'payment_update',
        title: 'Unfulfilled bounty queued for refund',
        body: `"${title}" expired before completion. Your payment has been automatically flagged for refund (5–7 business days).`,
        linkUrl: '/dashboard?tab=transactions',
      });
    }
  }

  await logAudit({
    actorId: actor?.id ?? null,
    actorRole: actor?.role ?? 'system_cron',
    action: 'lifecycle.expiry_cleanup',
    entityType: 'system',
    entityId: 'seven_day_lifecycle',
    ipAddress: actor?.ipAddress ?? null,
    metadata: { expiredTasks, expiredApplications, flaggedRefunds, ranAt: nowIso },
  });

  return { expiredTasks, expiredApplications, flaggedRefunds, ranAt: nowIso };
}
