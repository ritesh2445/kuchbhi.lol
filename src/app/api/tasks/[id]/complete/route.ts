import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';

const completeSchema = z.object({
  action: z.enum(['submit', 'confirm']),
  completionNote: z.string().trim().max(1000).optional().default(''),
  completionMediaUrl: z.string().max(600).nullable().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id: taskId } = await context.params;
    const data = completeSchema.parse(await req.json());
    const db = getDb();
    const nowIso = new Date().toISOString();

    const taskRes = await db.execute({
      sql: `SELECT * FROM tasks WHERE id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

    const asgRes = await db.execute({
      sql: `SELECT * FROM task_assignments WHERE task_id = ? LIMIT 1`,
      args: [taskId],
    });
    const asg = asgRes.rows[0];
    if (!asg) throw new ApiError(400, 'NO_ASSIGNMENT', 'No participant is assigned to this task yet.');

    const creatorId = String(task.creator_id);
    const assigneeId = String(asg.assignee_id);

    if (data.action === 'submit') {
      if (user.id !== assigneeId) {
        throw new ApiError(403, 'FORBIDDEN', 'Only the assigned participant can submit completion.');
      }
      await db.execute({
        sql: `UPDATE task_assignments
              SET status = 'submitted', completion_note = ?, completion_media_url = ?, submitted_at = ?, updated_at = ?
              WHERE id = ?`,
        args: [data.completionNote, data.completionMediaUrl ?? null, nowIso, nowIso, String(asg.id)],
      });
      await db.execute({
        sql: `UPDATE transactions SET status = 'completion_pending', updated_at = ?
              WHERE task_id = ? AND status = 'paid'`,
        args: [nowIso, taskId],
      });
      await createNotification({
        userId: creatorId,
        type: 'task_completed',
        title: 'Task submitted for review!',
        body: `Your assignee marked "${String(task.title)}" done. Review & confirm completion.`,
        linkUrl: `/tasks/${taskId}`,
      });
      return jsonOk({ status: 'submitted' });
    }

    // Confirm completion
    if (user.id !== creatorId) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the task creator can confirm completion.');
    }
    if (String(task.status) === 'completed') {
      return jsonOk({ status: 'completed' });
    }

    await db.execute({
      sql: `UPDATE task_assignments SET status = 'completed', confirmed_at = ?, updated_at = ? WHERE id = ?`,
      args: [nowIso, nowIso, String(asg.id)],
    });
    await db.execute({
      sql: `UPDATE tasks SET status = 'completed', completed_at = ?, updated_at = ? WHERE id = ?`,
      args: [nowIso, nowIso, taskId],
    });
    await db.execute({
      sql: `UPDATE transactions SET status = 'settled', settled_at = ?, updated_at = ?
            WHERE task_id = ? AND status IN ('paid','completion_pending')`,
      args: [nowIso, nowIso, taskId],
    });

    // Update completed counts + reputation
    await db.execute({
      sql: `UPDATE user_profiles SET completed_tasks_count = completed_tasks_count + 1, reputation_score = reputation_score + 10, updated_at = ?
            WHERE user_id IN (?, ?)`,
      args: [nowIso, creatorId, assigneeId],
    });

    await createNotification({
      userId: assigneeId,
      type: 'task_completed',
      title: 'Quest complete! Drop a review',
      body: `"${String(task.title)}" is officially marked completed. Any verified payment is now settled.`,
      linkUrl: `/tasks/${taskId}`,
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'task.completed',
      entityType: 'task',
      entityId: taskId,
      metadata: { assigneeId },
    });

    return jsonOk({ status: 'completed' });
  } catch (err) {
    return jsonError(err);
  }
}
