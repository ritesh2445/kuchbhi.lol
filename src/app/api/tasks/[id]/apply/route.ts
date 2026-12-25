import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { applicationCreateSchema } from '@/lib/validation';
import { isTaskExpired } from '@/lib/lifecycle';
import { isBlockedBetween } from '@/lib/safety';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id: taskId } = await context.params;
    const data = applicationCreateSchema.parse(await req.json());
    const db = getDb();

    const taskRes = await db.execute({
      sql: `SELECT t.*, c.is_sensitive_opt_in
            FROM tasks t JOIN task_categories c ON c.id = t.category_id
            WHERE t.id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

    const creatorId = String(task.creator_id);
    if (creatorId === user.id) {
      throw new ApiError(400, 'SELF_APPLY', 'You cannot apply to your own task.');
    }

    if (String(task.status) !== 'active' || isTaskExpired(String(task.status), task.expires_at ? String(task.expires_at) : null)) {
      throw new ApiError(400, 'TASK_EXPIRED', 'This task is no longer accepting applications (7-day drop closed).');
    }

    if (await isBlockedBetween(user.id, creatorId)) {
      throw new ApiError(403, 'BLOCKED', 'You cannot apply to this task.');
    }

    const consentReq = Number(task.consent_required) === 1 || Number(task.is_sensitive_opt_in) === 1;
    if (consentReq && !data.consentAcknowledged) {
      throw new ApiError(400, 'CONSENT_REQUIRED', 'Please confirm mutual consent & 18+ safety guidelines before applying.');
    }

    const dup = await db.execute({
      sql: `SELECT id FROM task_applications WHERE task_id = ? AND applicant_id = ? LIMIT 1`,
      args: [taskId, user.id],
    });
    if (dup.rows[0]) {
      throw new ApiError(409, 'ALREADY_APPLIED', 'You have already applied to this task.');
    }

    const appId = newId('app');
    const nowIso = new Date().toISOString();
    const proposedMinor =
      typeof data.proposedAmountMajor === 'number' ? Math.round(data.proposedAmountMajor * 100) : null;

    await db.execute({
      sql: `INSERT INTO task_applications
            (id, task_id, applicant_id, pitch, proposed_amount_minor, consent_acknowledged, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      args: [appId, taskId, user.id, data.pitch, proposedMinor, data.consentAcknowledged ? 1 : 0, nowIso, nowIso],
    });

    await db.execute({
      sql: `UPDATE tasks SET applications_count = applications_count + 1, updated_at = ? WHERE id = ?`,
      args: [nowIso, taskId],
    });

    await createNotification({
      userId: creatorId,
      type: 'application_received',
      title: `New application from ${user.displayName}`,
      body: `Applied to "${String(task.title)}". Open the task to accept or decline.`,
      linkUrl: `/tasks/${taskId}`,
    });

    return jsonOk({ id: appId, status: 'pending' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
