import { NextRequest } from 'next/server';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { forgotPasswordSchema } from '@/lib/validation';
import { createAuthToken } from '@/lib/auth';
import { assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { renderEmailShell, sendEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    enforceRateLimit(`forgot:${getClientIp(req)}`, RATE_LIMITS.authStrict);
    const data = forgotPasswordSchema.parse(await req.json());

    await ensureMigrated();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT id, email FROM users WHERE email = ? AND status = 'active' LIMIT 1`,
      args: [data.email],
    });
    const row = res.rows[0];
    let devPreviewPath: string | undefined;

    if (row) {
      const token = await createAuthToken(String(row.id), 'password_reset', 60);
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const resetUrl = `${appUrl}/auth/reset-password?token=${encodeURIComponent(token)}`;
      await sendEmail({
        to: String(row.email),
        subject: 'Reset your KuchBhi password',
        text: `Reset your password within 60 minutes: ${resetUrl}`,
        html: renderEmailShell(
          'Password reset request',
          '<p>Tap the button below to choose a new password. This link expires in 60 minutes.</p>',
          'Reset Password',
          resetUrl
        ),
      });
      if (!process.env.RESEND_API_KEY && process.env.NODE_ENV !== 'production') {
        devPreviewPath = `/auth/reset-password?token=${encodeURIComponent(token)}`;
      }
    }

    // Always return uniform success message to prevent email enumeration
    return jsonOk({
      message: 'If that email exists on KuchBhi, a reset link is on its way.',
      devPreviewPath,
    });
  } catch (err) {
    return jsonError(err);
  }
}
