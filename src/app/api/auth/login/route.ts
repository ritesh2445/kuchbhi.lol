import { NextRequest } from 'next/server';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { loginSchema } from '@/lib/validation';
import { verifyPassword } from '@/lib/crypto';
import { attachSessionCookie, createSession } from '@/lib/auth';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`login:${ip}`, RATE_LIMITS.authStrict);

    const body = await req.json();
    const data = loginSchema.parse(body);

    await ensureMigrated();
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT u.id, u.email, u.password_hash, u.role, u.status, u.email_verified_at,
                   p.username, p.display_name
            FROM users u
            JOIN user_profiles p ON p.user_id = u.id
            WHERE u.email = ? LIMIT 1`,
      args: [data.email],
    });
    const row = res.rows[0];
    if (!row || !verifyPassword(data.password, row.password_hash ? String(row.password_hash) : null)) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    if (row.status === 'suspended') {
      throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Your account is currently suspended. Contact support.');
    }
    if (row.status === 'deleted') {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    const userId = String(row.id);
    const session = await createSession(userId, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent'),
    });

    await logAudit({
      actorId: userId,
      actorRole: String(row.role),
      action: 'auth.login',
      entityType: 'user',
      entityId: userId,
      ipAddress: ip,
    });

    const response = jsonOk({
      user: {
        id: userId,
        email: String(row.email),
        username: String(row.username),
        displayName: String(row.display_name),
        role: String(row.role),
        emailVerified: Boolean(row.email_verified_at),
      },
    });
    attachSessionCookie(response, session.token, session.expiresAt);
    return response;
  } catch (err) {
    return jsonError(err);
  }
}
