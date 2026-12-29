import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    await requireRole('support_agent');
    const db = getDb();

    const [usersCnt, activeTasksCnt, expiredTasksCnt, openReportsCnt, storeStats] = await Promise.all([
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM users WHERE status <> 'deleted'`, args: [] }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'active'`, args: [] }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'expired'`, args: [] }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM reports WHERE status IN ('open','under_review')`, args: [] }),
      db.execute({
        sql: `SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_minor ELSE 0 END), 0) AS brand_revenue_minor
              FROM store_purchases`,
        args: [],
      }),
    ]);

    const brandRevenueMinor = Number(storeStats.rows[0]?.brand_revenue_minor ?? 0);

    return jsonOk({
      totalUsers: Number(usersCnt.rows[0]?.cnt ?? 0),
      activeTasks: Number(activeTasksCnt.rows[0]?.cnt ?? 0),
      expiredTasks: Number(expiredTasksCnt.rows[0]?.cnt ?? 0),
      openReports: Number(openReportsCnt.rows[0]?.cnt ?? 0),
      totalTransactions: Number(storeStats.rows[0]?.total_orders ?? 0),
      gmvMinor: brandRevenueMinor,
      commissionRevenueMinor: brandRevenueMinor,
      brandRevenueMinor,
    });
  } catch (err) {
    return jsonError(err);
  }
}
