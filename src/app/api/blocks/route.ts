import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';

const blockSchema = z.object({
  targetUserId: z.string().min(1),
  action: z.enum(['block', 'unblock']).default('block'),
});

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { targetUserId, action } = blockSchema.parse(await req.json());
    if (targetUserId === user.id) {
      throw new ApiError(400, 'INVALID_TARGET', 'You cannot block yourself.');
    }
    const db = getDb();
    if (action === 'unblock') {
      await db.execute({
        sql: `DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?`,
        args: [user.id, targetUserId],
      });
      return jsonOk({ blocked: false });
    }

    await db.execute({
      sql: `INSERT OR IGNORE INTO user_blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)`,
      args: [user.id, targetUserId, new Date().toISOString()],
    });
    // Also remove any connection between both users
    await db.execute({
      sql: `DELETE FROM connections WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
      args: [user.id, targetUserId, targetUserId, user.id],
    });
    return jsonOk({ blocked: true });
  } catch (err) {
    return jsonError(err);
  }
}
