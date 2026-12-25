import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    await requireRole('support_agent');
    const db = getDb();

    const [usersCnt, activeTasksCnt, expiredTasksCnt, openReportsCnt, txStats] = await Promise.all([
      db.execute(`SELECT COUNT(*) AS cnt FROM users WHERE status <> 'deleted'`),
      db.execute(`SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'active'`),
      db.execute(`SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'expired'`),
      db.execute(`SELECT COUNT(*) AS cnt FROM reports WHERE status IN ('open','under_review')`),
      db.execute(`SELECT
                    COUNT(*) AS total_tx,
                    COALESCE(SUM(CASE WHEN status IN ('paid','completion_pending','settled') THEN gross_amount_minor ELSE 0 END), 0) AS gmv_minor,
                    COALESCE(SUM(CASE WHEN status IN ('paid','completion_pending','settled') THEN commission_amount_minor ELSE 0 END), 0) AS revenue_minor
                  FROM transactions`),
    ]);

    return jsonOk({
      totalUsers: Number(usersCnt.rows[0]?.cnt ?? 0),
      activeTasks: Number(activeTasksCnt.rows[0]?.cnt ?? 0),
      expiredTasks: Number(expiredTasksCnt.rows[0]?.cnt ?? 0),
      openReports: Number(openReportsCnt.rows[0]?.cnt ?? 0),
      totalTransactions: Number(txStats.rows[0]?.total_tx ?? 0),
      gmvMinor: Number(txStats.rows[0]?.gmv_minor ?? 0),
      commissionRevenueMinor: Number(txStats.rows[0]?.revenue_minor ?? 0),
    });
  } catch (err) {
    return jsonError(err);
  }
}
