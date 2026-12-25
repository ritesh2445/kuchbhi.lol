import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { createOrderForTask } from '@/lib/payments';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const createOrderSchema = z.object({
  taskId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`pay:${user.id}`, RATE_LIMITS.payment);

    const data = createOrderSchema.parse(await req.json());
    const db = getDb();

    const taskRes = await db.execute({
      sql: `SELECT t.*, a.id AS assignment_id, a.assignee_id
            FROM tasks t
            LEFT JOIN task_assignments a ON a.task_id = t.id
            WHERE t.id = ? LIMIT 1`,
      args: [data.taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(task.creator_id) !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the task creator can initiate payment for this task.');
    }
    if (String(task.task_type) !== 'paid' || Number(task.reward_amount_minor) <= 0) {
      throw new ApiError(400, 'NOT_PAID_TASK', 'This task has no reward amount configured.');
    }
    if (!task.assignee_id) {
      throw new ApiError(400, 'NO_ASSIGNEE', 'Accept an applicant before initiating payment.');
    }

    // Never trust client-supplied amount or status! Always read authoritative reward from DB.
    const order = await createOrderForTask({
      taskId: data.taskId,
      assignmentId: String(task.assignment_id),
      payerId: user.id,
      payeeId: String(task.assignee_id),
      grossAmountMinor: Number(task.reward_amount_minor),
      currency: String(task.currency || 'INR'),
      idempotencyKey: data.idempotencyKey || `task_${data.taskId}_${String(task.assignment_id)}`,
    });

    return jsonOk(order, 201);
  } catch (err) {
    return jsonError(err);
  }
}
