import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();

    const [myTasksRes, myAppsRes, activeRes, savedRes, txRes, notifRes] = await Promise.all([
      db.execute({
        sql: `SELECT t.*, c.name AS category_name, c.color AS category_color
              FROM tasks t JOIN task_categories c ON c.id = t.category_id
              WHERE t.creator_id = ? ORDER BY t.created_at DESC LIMIT 50`,
        args: [user.id],
      }),
      db.execute({
        sql: `SELECT a.*, t.title AS task_title, t.status AS task_status, t.task_type, t.reward_amount_minor, t.currency
              FROM task_applications a JOIN tasks t ON t.id = a.task_id
              WHERE a.applicant_id = ? ORDER BY a.created_at DESC LIMIT 50`,
        args: [user.id],
      }),
      db.execute({
        sql: `SELECT asg.*, t.title AS task_title, t.task_type, t.reward_amount_minor, t.currency, t.status AS task_status
              FROM task_assignments asg JOIN tasks t ON t.id = asg.task_id
              WHERE asg.assignee_id = ? OR t.creator_id = ?
              ORDER BY asg.updated_at DESC LIMIT 50`,
        args: [user.id, user.id],
      }),
      db.execute({
        sql: `SELECT t.id, t.title, t.task_type, t.reward_amount_minor, t.currency, t.expires_at, t.status,
                     c.name AS category_name, c.color AS category_color
              FROM saved_tasks s
              JOIN tasks t ON t.id = s.task_id
              JOIN task_categories c ON c.id = t.category_id
              WHERE s.user_id = ? ORDER BY s.created_at DESC LIMIT 50`,
        args: [user.id],
      }),
      db.execute({
        sql: `SELECT tx.*, t.title AS task_title,
                     payer.display_name AS payer_name, payee.display_name AS payee_name
              FROM transactions tx
              JOIN tasks t ON t.id = tx.task_id
              JOIN user_profiles payer ON payer.user_id = tx.payer_id
              JOIN user_profiles payee ON payee.user_id = tx.payee_id
              WHERE tx.payer_id = ? OR tx.payee_id = ?
              ORDER BY tx.created_at DESC LIMIT 50`,
        args: [user.id, user.id],
      }),
      db.execute({
        sql: `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40`,
        args: [user.id],
      }),
    ]);

    let earningsMinor = 0;
    let spendingMinor = 0;
    for (const r of txRes.rows) {
      const status = String(r.status);
      if (['paid', 'completion_pending', 'settled'].includes(status)) {
        if (String(r.payee_id) === user.id) earningsMinor += Number(r.net_amount_minor ?? 0);
        if (String(r.payer_id) === user.id) spendingMinor += Number(r.gross_amount_minor ?? 0);
      }
    }

    return jsonOk({
      summary: {
        earningsMinor,
        spendingMinor,
        activeTasksCount: myTasksRes.rows.filter((r) => String(r.status) === 'active').length,
        completedTasksCount: user.completedTasksCount,
        avgRating: user.avgRating,
        reputationScore: user.reputationScore,
      },
      myTasks: myTasksRes.rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        status: String(r.status),
        taskType: String(r.task_type),
        rewardAmountMinor: Number(r.reward_amount_minor),
        currency: String(r.currency),
        applicationsCount: Number(r.applications_count),
        expiresAt: r.expires_at ? String(r.expires_at) : null,
        categoryName: String(r.category_name),
        categoryColor: String(r.category_color),
      })),
      myApplications: myAppsRes.rows.map((r) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        taskTitle: String(r.task_title),
        taskStatus: String(r.task_status),
        status: String(r.status),
        pitch: String(r.pitch),
        taskType: String(r.task_type),
        rewardAmountMinor: Number(r.reward_amount_minor),
        currency: String(r.currency),
        createdAt: String(r.created_at),
      })),
      assignments: activeRes.rows.map((r) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        taskTitle: String(r.task_title),
        taskStatus: String(r.task_status),
        assignmentStatus: String(r.status),
        role: String(r.assignee_id) === user.id ? 'assignee' : 'creator',
        taskType: String(r.task_type),
        rewardAmountMinor: Number(r.reward_amount_minor),
        currency: String(r.currency),
      })),
      savedTasks: savedRes.rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        status: String(r.status),
        taskType: String(r.task_type),
        rewardAmountMinor: Number(r.reward_amount_minor),
        currency: String(r.currency),
        expiresAt: r.expires_at ? String(r.expires_at) : null,
        categoryName: String(r.category_name),
        categoryColor: String(r.category_color),
      })),
      transactions: txRes.rows.map((r) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        taskTitle: String(r.task_title),
        direction: String(r.payer_id) === user.id ? 'outgoing' : 'incoming',
        counterparty: String(r.payer_id) === user.id ? String(r.payee_name) : String(r.payer_name),
        provider: String(r.provider),
        grossAmountMinor: Number(r.gross_amount_minor),
        commissionAmountMinor: Number(r.commission_amount_minor),
        netAmountMinor: Number(r.net_amount_minor),
        currency: String(r.currency),
        status: String(r.status),
        createdAt: String(r.created_at),
      })),
      notifications: notifRes.rows.map((r) => ({
        id: String(r.id),
        type: String(r.type),
        title: String(r.title),
        body: String(r.body),
        linkUrl: r.link_url ? String(r.link_url) : null,
        isRead: Number(r.is_read) === 1,
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
