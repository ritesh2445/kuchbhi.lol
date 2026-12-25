import { NextRequest } from 'next/server';
import { z } from 'zod';
import { hasMinRole, requireRole, revokeAllUserSessions, type UserRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit, logModerationAction } from '@/lib/audit';

const adminUserPatchSchema = z.object({
  userId: z.string().min(1),
  action: z.enum(['suspend', 'restore', 'set_role']),
  reason: z.string().trim().max(500).optional().default(''),
  role: z.enum(['user', 'support_agent', 'moderator', 'admin', 'super_admin']).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await requireRole('support_agent');
    const q = (req.nextUrl.searchParams.get('q') || '').trim().toLowerCase();
    const db = getDb();

    const res = q
      ? await db.execute({
          sql: `SELECT u.id, u.email, u.role, u.status, u.suspension_reason, u.created_at,
                       p.username, p.display_name, p.location_city, p.reputation_score, p.completed_tasks_count
                FROM users u JOIN user_profiles p ON p.user_id = u.id
                WHERE LOWER(u.email) LIKE ? OR LOWER(p.username) LIKE ? OR LOWER(p.display_name) LIKE ?
                ORDER BY u.created_at DESC LIMIT 100`,
          args: [`%${q}%`, `%${q}%`, `%${q}%`],
        })
      : await db.execute({
          sql: `SELECT u.id, u.email, u.role, u.status, u.suspension_reason, u.created_at,
                       p.username, p.display_name, p.location_city, p.reputation_score, p.completed_tasks_count
                FROM users u JOIN user_profiles p ON p.user_id = u.id
                ORDER BY u.created_at DESC LIMIT 100`,
          args: [],
        });

    return jsonOk({
      users: res.rows.map((r) => ({
        id: String(r.id),
        email: String(r.email),
        role: String(r.role),
        status: String(r.status),
        suspensionReason: r.suspension_reason ? String(r.suspension_reason) : null,
        username: String(r.username),
        displayName: String(r.display_name),
        locationCity: String(r.location_city ?? ''),
        reputationScore: Number(r.reputation_score ?? 100),
        completedTasksCount: Number(r.completed_tasks_count ?? 0),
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
    const actor = await requireRole('moderator');
    const data = adminUserPatchSchema.parse(await req.json());
    const db = getDb();

    const targetRes = await db.execute({
      sql: `SELECT id, role, status FROM users WHERE id = ? LIMIT 1`,
      args: [data.userId],
    });
    const target = targetRes.rows[0];
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'User not found.');
    const targetRole = String(target.role) as UserRole;

    if (data.action === 'set_role') {
      if (!hasMinRole(actor.role, 'super_admin')) {
        throw new ApiError(403, 'FORBIDDEN', 'Only Super Admins can change staff roles.');
      }
      if (!data.role) throw new ApiError(400, 'MISSING_ROLE', 'Provide a target role.');
      await db.execute({
        sql: `UPDATE users SET role = ?, updated_at = ? WHERE id = ?`,
        args: [data.role, new Date().toISOString(), data.userId],
      });
      await logAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: 'admin.role_changed',
        entityType: 'user',
        entityId: data.userId,
        ipAddress: getClientIp(req),
        metadata: { from: targetRole, to: data.role, reason: data.reason },
      });
      return jsonOk({ role: data.role });
    }

    if (targetRole !== 'user' && !hasMinRole(actor.role, 'admin')) {
      throw new ApiError(403, 'FORBIDDEN', 'Moderators cannot suspend staff accounts.');
    }

    const nowIso = new Date().toISOString();
    if (data.action === 'suspend') {
      await db.execute({
        sql: `UPDATE users SET status = 'suspended', suspension_reason = ?, updated_at = ? WHERE id = ?`,
        args: [data.reason || 'Policy violation', nowIso, data.userId],
      });
      await revokeAllUserSessions(data.userId);
    } else {
      await db.execute({
        sql: `UPDATE users SET status = 'active', suspension_reason = NULL, updated_at = ? WHERE id = ?`,
        args: [nowIso, data.userId],
      });
    }

    await logModerationAction({
      actorId: actor.id,
      targetType: 'user',
      targetId: data.userId,
      action: data.action,
      reason: data.reason || `Admin ${data.action}`,
    });
    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: `admin.user_${data.action}`,
      entityType: 'user',
      entityId: data.userId,
      ipAddress: getClientIp(req),
      metadata: { reason: data.reason },
    });

    return jsonOk({ status: data.action === 'suspend' ? 'suspended' : 'active' });
  } catch (err) {
    return jsonError(err);
  }
}
