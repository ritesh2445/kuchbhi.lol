import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { assertCsrf, jsonError, jsonOk } from '@/lib/http';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id: taskId } = await context.params;
    const db = getDb();

    const existing = await db.execute({
      sql: `SELECT 1 FROM saved_tasks WHERE user_id = ? AND task_id = ? LIMIT 1`,
      args: [user.id, taskId],
    });

    if (existing.rows[0]) {
      await db.execute({
        sql: `DELETE FROM saved_tasks WHERE user_id = ? AND task_id = ?`,
        args: [user.id, taskId],
      });
      return jsonOk({ saved: false });
    }

    await db.execute({
      sql: `INSERT OR IGNORE INTO saved_tasks (user_id, task_id, created_at) VALUES (?, ?, ?)`,
      args: [user.id, taskId, new Date().toISOString()],
    });
    return jsonOk({ saved: true });
  } catch (err) {
    return jsonError(err);
  }
}
