import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { attachSessionCookie, createSession } from '@/lib/auth';
import { newId, slugifyUsername } from '@/lib/ids';
import { getClientIp } from '@/lib/http';
import { logAudit } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const savedState = req.cookies.get('kb_oauth_state')?.value;
  const verifier = req.cookies.get('kb_oauth_verifier')?.value;

  if (!code || !state || !savedState || state !== savedState || !verifier) {
    return NextResponse.redirect(`${appUrl}/auth/login?error=google_state_invalid`);
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(`${appUrl}/auth/login?error=google_token_failed`);
    }
    const tokens = (await tokenRes.json()) as { access_token: string };
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!profileRes.ok) {
      return NextResponse.redirect(`${appUrl}/auth/login?error=google_profile_failed`);
    }
    const g = (await profileRes.json()) as {
      sub: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    await ensureMigrated();
    const db = getDb();
    const nowIso = new Date().toISOString();

    const oauthRes = await db.execute({
      sql: `SELECT user_id FROM oauth_accounts WHERE provider = 'google' AND provider_account_id = ? LIMIT 1`,
      args: [g.sub],
    });
    let userId = oauthRes.rows[0]?.user_id ? String(oauthRes.rows[0].user_id) : null;

    if (!userId) {
      const emailRes = await db.execute({
        sql: `SELECT id FROM users WHERE email = ? LIMIT 1`,
        args: [g.email.toLowerCase()],
      });
      if (emailRes.rows[0]) {
        userId = String(emailRes.rows[0].id);
      } else {
        userId = newId('usr');
        const baseName = slugifyUsername((g.name || g.email.split('@')[0] || 'human').replace(/\s+/g, '_')) || 'human';
        const username = `${baseName}_${Math.floor(Math.random() * 900 + 100)}`.slice(0, 24);
        await db.execute({
          sql: `INSERT INTO users (id, email, email_verified_at, password_hash, role, status, age_verified_18_plus, created_at, updated_at)
                VALUES (?, ?, ?, NULL, 'user', 'active', 1, ?, ?)`,
          args: [userId, g.email.toLowerCase(), g.email_verified ? nowIso : null, nowIso, nowIso],
        });
        await db.execute({
          sql: `INSERT INTO user_profiles (user_id, username, display_name, avatar_url, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [userId, username, g.name || username, g.picture ?? null, nowIso, nowIso],
        });
      }

      await db.execute({
        sql: `INSERT OR IGNORE INTO oauth_accounts (id, user_id, provider, provider_account_id, created_at)
              VALUES (?, ?, 'google', ?, ?)`,
        args: [newId('oa'), userId, g.sub, nowIso],
      });
    }

    const session = await createSession(userId, {
      ipAddress: getClientIp(req),
      userAgent: req.headers.get('user-agent'),
    });
    await logAudit({
      actorId: userId,
      action: 'auth.google_login',
      entityType: 'user',
      entityId: userId,
      ipAddress: getClientIp(req),
    });

    const res = NextResponse.redirect(`${appUrl}/dashboard`);
    attachSessionCookie(res, session.token, session.expiresAt);
    res.cookies.delete('kb_oauth_state');
    res.cookies.delete('kb_oauth_verifier');
    return res;
  } catch (err) {
    console.error('[Google OAuth error]', err);
    return NextResponse.redirect(`${appUrl}/auth/login?error=google_error`);
  }
}
