import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { generateOpaqueToken, sha256Hex } from './crypto';
import { newId } from './ids';
import { ApiError } from './http';

export type UserRole = 'user' | 'support_agent' | 'moderator' | 'admin' | 'super_admin';

export const ROLE_RANK: Record<UserRole, number> = {
  user: 0,
  support_agent: 1,
  moderator: 2,
  admin: 3,
  super_admin: 4,
};

export const SESSION_COOKIE_NAME = 'kb_session';
const SESSION_TTL_DAYS = 14;

export interface SessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  status: 'active' | 'suspended' | 'deleted';
  ageVerified18Plus: boolean;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  locationCity: string;
  locationRegion: string;
  locationCountry: string;
  datingOptIn: boolean;
  reputationScore: number;
  avgRating: number;
  reviewCount: number;
  completedTasksCount: number;
  sessionId: string;
}

export function hasRole(userRole: UserRole, allowed: UserRole[]): boolean {
  return allowed.includes(userRole);
}

export function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
  return ROLE_RANK[userRole] >= ROLE_RANK[minRole];
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{ token: string; sessionId: string; expiresAt: string }> {
  await ensureMigrated();
  const db = getDb();
  const token = generateOpaqueToken(32);
  const tokenHash = sha256Hex(token);
  const sessionId = newId('ses');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await db.execute({
    sql: `INSERT INTO sessions (id, user_id, token_hash, ip_address, user_agent, expires_at, created_at, last_seen_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      sessionId,
      userId,
      tokenHash,
      meta?.ipAddress ?? null,
      (meta?.userAgent ?? '').slice(0, 300) || null,
      expires.toISOString(),
      now.toISOString(),
      now.toISOString(),
    ],
  });

  return { token, sessionId, expiresAt: expires.toISOString() };
}

export function attachSessionCookie(res: NextResponse, token: string, expiresAt: string): void {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function getSessionUserFromToken(rawToken: string | undefined | null): Promise<SessionUser | null> {
  if (!rawToken || rawToken.length < 20) return null;
  await ensureMigrated();
  const db = getDb();
  const tokenHash = sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const result = await db.execute({
    sql: `SELECT
            s.id AS session_id,
            s.expires_at,
            u.id,
            u.email,
            u.email_verified_at,
            u.role,
            u.status,
            u.age_verified_18_plus,
            p.username,
            p.display_name,
            p.avatar_url,
            p.bio,
            p.location_city,
            p.location_region,
            p.location_country,
            p.dating_opt_in,
            p.reputation_score,
            p.avg_rating,
            p.review_count,
            p.completed_tasks_count
          FROM sessions s
          JOIN users u ON u.id = s.user_id
          JOIN user_profiles p ON p.user_id = u.id
          WHERE s.token_hash = ? AND s.expires_at > ?
          LIMIT 1`,
    args: [tokenHash, nowIso],
  });

  const row = result.rows[0];
  if (!row) return null;
  if (row.status !== 'active') return null;

  return {
    id: String(row.id),
    email: String(row.email),
    emailVerified: Boolean(row.email_verified_at),
    role: String(row.role) as UserRole,
    status: String(row.status) as 'active' | 'suspended' | 'deleted',
    ageVerified18Plus: Number(row.age_verified_18_plus) === 1,
    username: String(row.username),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    bio: String(row.bio ?? ''),
    locationCity: String(row.location_city ?? ''),
    locationRegion: String(row.location_region ?? ''),
    locationCountry: String(row.location_country ?? 'IN'),
    datingOptIn: Number(row.dating_opt_in) === 1,
    reputationScore: Number(row.reputation_score ?? 100),
    avgRating: Number(row.avg_rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    completedTasksCount: Number(row.completed_tasks_count ?? 0),
    sessionId: String(row.session_id),
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getSessionUserFromToken(raw);
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
  }
  return user;
}

export async function requireRole(minRole: UserRole): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasMinRole(user.role, minRole)) {
    throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action.');
  }
  return user;
}

export async function revokeSessionByToken(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  await ensureMigrated();
  const db = getDb();
  await db.execute({
    sql: `DELETE FROM sessions WHERE token_hash = ?`,
    args: [sha256Hex(rawToken)],
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await ensureMigrated();
  const db = getDb();
  await db.execute({
    sql: `DELETE FROM sessions WHERE user_id = ?`,
    args: [userId],
  });
}

export async function createAuthToken(
  userId: string,
  type: 'email_verify' | 'password_reset',
  ttlMinutes = type === 'email_verify' ? 60 * 24 : 60
): Promise<string> {
  await ensureMigrated();
  const db = getDb();
  const raw = generateOpaqueToken(32);
  const hash = sha256Hex(raw);
  const now = new Date();
  const expires = new Date(now.getTime() + ttlMinutes * 60 * 1000);

  await db.execute({
    sql: `UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND type = ? AND used_at IS NULL`,
    args: [now.toISOString(), userId, type],
  });

  await db.execute({
    sql: `INSERT INTO auth_tokens (id, user_id, type, token_hash, expires_at, used_at, created_at)
          VALUES (?, ?, ?, ?, ?, NULL, ?)`,
    args: [newId('tok'), userId, type, hash, expires.toISOString(), now.toISOString()],
  });

  return raw;
}

export async function consumeAuthToken(
  rawToken: string,
  type: 'email_verify' | 'password_reset'
): Promise<string | null> {
  await ensureMigrated();
  const db = getDb();
  const hash = sha256Hex(rawToken);
  const nowIso = new Date().toISOString();

  const res = await db.execute({
    sql: `SELECT id, user_id FROM auth_tokens
          WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > ?
          LIMIT 1`,
    args: [hash, type, nowIso],
  });
  const row = res.rows[0];
  if (!row) return null;

  const upd = await db.execute({
    sql: `UPDATE auth_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL`,
    args: [nowIso, String(row.id)],
  });
  if (upd.rowsAffected === 0) return null;

  return String(row.user_id);
}
