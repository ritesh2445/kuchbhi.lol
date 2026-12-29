import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';

const createReplySchema = z.object({
  body: z.string().trim().min(1, 'Write a reply.').max(320),
  isAnonymous: z.boolean().optional().default(false),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: postId } = await params;
    await ensureMigrated();
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT * FROM social_replies WHERE post_id = ? ORDER BY created_at ASC LIMIT 60`,
      args: [postId],
    });

    return jsonOk({
      replies: res.rows.map((r) => {
        const isAnonymous = Number(r.is_anonymous ?? 0) === 1;
        return {
          id: String(r.id),
          authorHandle: isAnonymous ? String(r.anon_alias || 'Anonymous Ghost') : String(r.author_handle),
          isAnonymous,
          body: String(r.body),
          createdAt: String(r.created_at),
        };
      }),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertCsrf(req);
    enforceRateLimit(`reply:${getClientIp(req)}`, RATE_LIMITS.message);
    const { id: postId } = await params;
    const data = createReplySchema.parse(await req.json());

    const safety = screenContentForSafety(data.body);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Harassment, doxxing, and illegal content are banned.');
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const isAnonymous = data.isAnonymous || !user;
    const anonAlias = isAnonymous ? `Anon #${Math.floor(100 + Math.random() * 899)}` : null;
    const authorHandle = user ? `@${user.username}` : anonAlias!;
    const id = newId('rep');
    const nowIso = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO social_replies (id, post_id, user_id, author_handle, is_anonymous, anon_alias, body, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, postId, user?.id ?? null, authorHandle, isAnonymous ? 1 : 0, anonAlias, data.body, nowIso],
    });

    await db.execute({
      sql: `UPDATE social_posts SET replies_count = replies_count + 1 WHERE id = ?`,
      args: [postId],
    });

    return jsonOk(
      {
        id,
        authorHandle: isAnonymous ? anonAlias! : authorHandle,
        isAnonymous,
        body: data.body,
        createdAt: nowIso,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
