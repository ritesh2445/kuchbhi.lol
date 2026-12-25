import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit, logModerationAction } from '@/lib/audit';

const taskModSchema = z.object({
  taskId: z.string().min(1),
  action: z.enum(['remove', 'restore', 'feature', 'unfeature']),
  reason: z.string().trim().max(500).optional().default(''),
});

export async function GET(req: NextRequest) {
  try {
    await requireRole('support_agent');
    const status = req.nextUrl.searchParams.get('status') || 'all';
    const db = getDb();

    const res =
      status === 'all'
        ? await db.execute({
            sql: `SELECT t.*, c.name AS category_name, p.username AS creator_username
                  FROM tasks t
                  JOIN task_categories c ON c.id = t.category_id
                  JOIN user_profiles p ON p.user_id = t.creator_id
                  ORDER BY t.created_at DESC LIMIT 120`,
            args: [],
          })
        : await db.execute({
            sql: `SELECT t.*, c.name AS category_name, p.username AS creator_username
                  FROM tasks t
                  JOIN task_categories c ON c.id = t.category_id
                  JOIN user_profiles p ON p.user_id = t.creator_id
                  WHERE t.status = ?
                  ORDER BY t.created_at DESC LIMIT 120`,
            args: [status],
          });

    return jsonOk({
      tasks: res.rows.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        status: String(r.status),
        taskType: String(r.task_type),
        rewardAmountMinor: Number(r.reward_amount_minor),
        currency: String(r.currency),
        isFeatured: Number(r.is_featured) === 1,
        isDemoSeed: Number(r.is_demo_seed) === 1,
        categoryName: String(r.category_name),
        creatorUsername: String(r.creator_username),
        applicationsCount: Number(r.applications_count),
        expiresAt: r.expires_at ? String(r.expires_at) : null,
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
    const data = taskModSchema.parse(await req.json());
    const minRole = data.action === 'feature' || data.action === 'unfeature' ? 'admin' : 'moderator';
    const actor = await requireRole(minRole);
    const db = getDb();

    const existing = await db.execute({ sql: `SELECT id FROM tasks WHERE id = ? LIMIT 1`, args: [data.taskId] });
    if (!existing.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');

    const nowIso = new Date().toISOString();
    if (data.action === 'remove') {
      await db.execute({
        sql: `UPDATE tasks SET status = 'removed', updated_at = ? WHERE id = ?`,
        args: [nowIso, data.taskId],
      });
    } else if (data.action === 'restore') {
      await db.execute({
        sql: `UPDATE tasks SET status = 'active', updated_at = ? WHERE id = ?`,
        args: [nowIso, data.taskId],
      });
    } else if (data.action === 'feature') {
      await db.execute({
        sql: `UPDATE tasks SET is_featured = 1, updated_at = ? WHERE id = ?`,
        args: [nowIso, data.taskId],
      });
    } else {
      await db.execute({
        sql: `UPDATE tasks SET is_featured = 0, updated_at = ? WHERE id = ?`,
        args: [nowIso, data.taskId],
      });
    }

    await logModerationAction({
      actorId: actor.id,
      targetType: 'task',
      targetId: data.taskId,
      action: data.action,
      reason: data.reason || `Admin ${data.action}`,
    });
    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: `admin.task_${data.action}`,
      entityType: 'task',
      entityId: data.taskId,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
