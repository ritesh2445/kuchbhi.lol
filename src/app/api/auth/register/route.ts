import { NextRequest } from 'next/server';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { registerSchema } from '@/lib/validation';
import { hashPassword } from '@/lib/crypto';
import { attachSessionCookie, createAuthToken, createSession } from '@/lib/auth';
import { assertCsrf, ApiError, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { renderEmailShell, sendEmail } from '@/lib/email';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`reg:${ip}`, RATE_LIMITS.auth);

    const body = await req.json();
    const data = registerSchema.parse(body);

    await ensureMigrated();
    const db = getDb();

    const dupEmail = await db.execute({
      sql: `SELECT id FROM users WHERE email = ? LIMIT 1`,
      args: [data.email],
    });
    if (dupEmail.rows[0]) {
      throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const dupUser = await db.execute({
      sql: `SELECT user_id FROM user_profiles WHERE username = ? LIMIT 1`,
      args: [data.username],
    });
    if (dupUser.rows[0]) {
      throw new ApiError(409, 'USERNAME_EXISTS', 'That username is already taken. Try something wilder.');
    }

    const userId = newId('usr');
    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(data.password);

    await db.execute({
      sql: `INSERT INTO users (id, email, email_verified_at, password_hash, role, status, age_verified_18_plus, created_at, updated_at)
            VALUES (?, ?, NULL, ?, 'user', 'active', 1, ?, ?)`,
      args: [userId, data.email, passwordHash, nowIso, nowIso],
    });

    await db.execute({
      sql: `INSERT INTO user_profiles
            (user_id, username, display_name, location_city, location_country, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [userId, data.username, data.displayName, data.city, data.country.toUpperCase(), nowIso, nowIso],
    });

    const verifyToken = await createAuthToken(userId, 'email_verify', 60 * 24);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const verifyUrl = `${appUrl}/auth/verify?token=${encodeURIComponent(verifyToken)}`;

    await sendEmail({
      to: data.email,
      subject: 'Welcome to KuchBhi — verify your email',
      text: `Hey ${data.displayName},\n\nVerify your KuchBhi account: ${verifyUrl}\n\nLife is boring. KuchBhi isn't.`,
      html: renderEmailShell(
        'Welcome to the chaos!',
        `<p>Hey <strong>${data.displayName}</strong>,</p><p>Tap below to verify your email and unlock all KuchBhi features.</p>`,
        'Verify My Email',
        verifyUrl
      ),
    });

    const session = await createSession(userId, {
      ipAddress: ip,
      userAgent: req.headers.get('user-agent'),
    });

    await logAudit({
      actorId: userId,
      actorRole: 'user',
      action: 'auth.register',
      entityType: 'user',
      entityId: userId,
      ipAddress: ip,
      metadata: { username: data.username },
    });

    const res = jsonOk(
      {
        user: {
          id: userId,
          email: data.email,
          username: data.username,
          displayName: data.displayName,
          role: 'user',
          emailVerified: false,
        },
        verificationPreviewPath: process.env.RESEND_API_KEY ? undefined : `/auth/verify?token=${encodeURIComponent(verifyToken)}`,
      },
      201
    );
    attachSessionCookie(res, session.token, session.expiresAt);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
