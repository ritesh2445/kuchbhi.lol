import { NextRequest } from 'next/server';
import { resetPasswordSchema } from '@/lib/validation';
import { consumeAuthToken, revokeAllUserSessions } from '@/lib/auth';
import { hashPassword } from '@/lib/crypto';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const data = resetPasswordSchema.parse(await req.json());
    const userId = await consumeAuthToken(data.token, 'password_reset');
    if (!userId) {
      throw new ApiError(400, 'TOKEN_EXPIRED', 'Password reset link is invalid or expired.');
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
      args: [hashPassword(data.password), nowIso, userId],
    });
    await revokeAllUserSessions(userId);

    await createNotification({
      userId,
      type: 'security_alert',
      title: 'Password changed',
      body: 'Your KuchBhi password was updated and all active sessions were signed out.',
      linkUrl: '/auth/login',
    });

    await logAudit({
      actorId: userId,
      action: 'auth.password_reset',
      entityType: 'user',
      entityId: userId,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ reset: true });
  } catch (err) {
    return jsonError(err);
  }
}
