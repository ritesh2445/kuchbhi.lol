import { NextRequest } from 'next/server';
import { clearSessionCookie, requireUser, revokeAllUserSessions } from '@/lib/auth';
import { getDb } from '@/db/client';
import { assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';

/**
 * Account deletion with legal/financial data retention separation:
 * Anonymizes PII and revokes sessions, hides public tasks, but keeps
 * transactions, payment_events, reviews, disputes, and audit_logs intact.
 */
export async function DELETE(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const db = getDb();
    const nowIso = new Date().toISOString();
    const anonSuffix = user.id.slice(-8);

    await db.execute({
      sql: `UPDATE users
            SET email = ?, password_hash = NULL, status = 'deleted',
                deletion_requested_at = ?, deleted_at = ?, updated_at = ?
            WHERE id = ?`,
      args: [`deleted_${anonSuffix}@deleted.kuchbhi.invalid`, nowIso, nowIso, nowIso, user.id],
    });

    await db.execute({
      sql: `UPDATE user_profiles
            SET username = ?, display_name = 'Deleted User', bio = '', avatar_url = NULL,
                location_city = '', location_region = '', interests_json = '[]', skills_json = '[]',
                profile_visibility = 'private', dating_opt_in = 0, updated_at = ?
            WHERE user_id = ?`,
      args: [`deleted_${anonSuffix}`, nowIso, user.id],
    });

    await db.execute({
      sql: `UPDATE tasks SET status = 'cancelled', updated_at = ? WHERE creator_id = ? AND status IN ('draft','active')`,
      args: [nowIso, user.id],
    });

    await revokeAllUserSessions(user.id);

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'account.deleted_anonymized',
      entityType: 'user',
      entityId: user.id,
      ipAddress: getClientIp(req),
    });

    const res = jsonOk({ deleted: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
