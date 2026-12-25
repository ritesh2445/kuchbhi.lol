import { NextRequest } from 'next/server';
import { consumeAuthToken } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { token?: string };
    const token = String(body.token || '');
    if (token.length < 16) {
      throw new ApiError(400, 'INVALID_TOKEN', 'Verification token is invalid.');
    }
    const userId = await consumeAuthToken(token, 'email_verify');
    if (!userId) {
      throw new ApiError(400, 'TOKEN_EXPIRED', 'Verification link is invalid or has expired.');
    }
    const db = getDb();
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `UPDATE users SET email_verified_at = ?, updated_at = ? WHERE id = ?`,
      args: [nowIso, nowIso, userId],
    });
    await logAudit({
      actorId: userId,
      action: 'auth.email_verified',
      entityType: 'user',
      entityId: userId,
    });
    return jsonOk({ verified: true });
  } catch (err) {
    return jsonError(err);
  }
}
