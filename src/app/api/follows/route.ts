import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { requireUser } from '@/lib/auth';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { createNotification } from '@/lib/notifications';

const followSchema = z.object({
  targetUserId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const data = followSchema.parse(await req.json());

    if (data.targetUserId === user.id) {
      throw new ApiError(400, 'SELF_FOLLOW', 'You already follow yourself in spirit.');
    }

    await ensureMigrated();
    const db = getDb();

    const existing = await db.execute({
      sql: `SELECT 1 FROM user_follows WHERE follower_id = ? AND following_id = ? LIMIT 1`,
      args: [user.id, data.targetUserId],
    });

    if (existing.rows[0]) {
      await db.execute({
        sql: `DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?`,
        args: [user.id, data.targetUserId],
      });
      return jsonOk({ following: false });
    }

    await db.execute({
      sql: `INSERT INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)`,
      args: [user.id, data.targetUserId, new Date().toISOString()],
    });

    await createNotification({
      userId: data.targetUserId,
      type: 'connection_request',
      title: `@${user.username} started following you`,
      body: 'Your unfiltered posts will now show up in their Following feed!',
      linkUrl: `/users/${user.username}`,
    });

    return jsonOk({ following: true }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
