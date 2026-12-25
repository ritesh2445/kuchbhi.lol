import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

const decisionSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; appId: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id: taskId, appId } = await context.params;
    const { action } = decisionSchema.parse(await req.json());
    const db = getDb();
    const nowIso = new Date().toISOString();

    const taskRes = await db.execute({
      sql: `SELECT * FROM tasks WHERE id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(task.creator_id) !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the task creator can manage applications.');
    }

    const appRes = await db.execute({
      sql: `SELECT * FROM task_applications WHERE id = ? AND task_id = ? LIMIT 1`,
      args: [appId, taskId],
    });
    const app = appRes.rows[0];
    if (!app) throw new ApiError(404, 'NOT_FOUND', 'Application not found.');
    if (String(app.status) !== 'pending') {
      throw new ApiError(400, 'INVALID_STATUS', 'This application has already been processed.');
    }

    const applicantId = String(app.applicant_id);

    if (action === 'reject') {
      await db.execute({
        sql: `UPDATE task_applications SET status = 'rejected', updated_at = ? WHERE id = ?`,
        args: [nowIso, appId],
      });
      await createNotification({
        userId: applicantId,
        type: 'application_rejected',
        title: 'Application update',
        body: `Your application for "${String(task.title)}" wasn't selected this time. Plenty more wild drops waiting!`,
        linkUrl: `/explore`,
      });
      return jsonOk({ status: 'rejected' });
    }

    if (String(task.status) !== 'active') {
      throw new ApiError(400, 'TASK_NOT_ACTIVE', 'This task can no longer accept applicants.');
    }

    // Accept application -> reject other pending -> create assignment -> move task to in_progress -> create conversation
    await db.execute({
      sql: `UPDATE task_applications SET status = 'accepted', updated_at = ? WHERE id = ?`,
      args: [nowIso, appId],
    });
    await db.execute({
      sql: `UPDATE task_applications SET status = 'rejected', updated_at = ? WHERE task_id = ? AND id <> ? AND status = 'pending'`,
      args: [nowIso, taskId, appId],
    });
    await db.execute({
      sql: `UPDATE tasks SET status = 'in_progress', updated_at = ? WHERE id = ?`,
      args: [nowIso, taskId],
    });

    const assignmentId = newId('asg');
    await db.execute({
      sql: `INSERT INTO task_assignments (id, task_id, application_id, assignee_id, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'active', ?, ?)`,
      args: [assignmentId, taskId, appId, applicantId, nowIso, nowIso],
    });

    // Auto-create a task-specific conversation so both participants can coordinate
    const convId = newId('cnv');
    await db.execute({
      sql: `INSERT INTO conversations (id, task_id, type, created_at, last_message_at)
            VALUES (?, ?, 'task', ?, ?)`,
      args: [convId, taskId, nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)`,
      args: [convId, user.id, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, NULL)`,
      args: [convId, applicantId],
    });
    await db.execute({
      sql: `INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at)
            VALUES (?, ?, ?, ?, 0, ?)`,
      args: [
        newId('msg'),
        convId,
        user.id,
        `Accepted your application for "${String(task.title)}"! Let's coordinate details right here.`,
        nowIso,
      ],
    });

    await createNotification({
      userId: applicantId,
      type: 'application_accepted',
      title: 'You got picked! 🎉',
      body: `You were accepted for "${String(task.title)}". Jump into messages to coordinate.`,
      linkUrl: `/messages?conversation=${convId}`,
    });

    return jsonOk({ status: 'accepted', assignmentId, conversationId: convId });
  } catch (err) {
    return jsonError(err);
  }
}
