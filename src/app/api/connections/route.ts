import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { isBlockedBetween } from '@/lib/safety';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

const connPostSchema = z.object({ targetUserId: z.string().min(1) });
const connPatchSchema = z.object({
  connectionId: z.string().min(1),
  action: z.enum(['accept', 'reject']),
});

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT c.*,
                   rp.username AS req_username, rp.display_name AS req_name, rp.avatar_url AS req_avatar,
                   ap.username AS add_username, ap.display_name AS add_name, ap.avatar_url AS add_avatar
            FROM connections c
            JOIN user_profiles rp ON rp.user_id = c.requester_id
            JOIN user_profiles ap ON ap.user_id = c.addressee_id
            WHERE c.requester_id = ? OR c.addressee_id = ?
            ORDER BY c.updated_at DESC`,
      args: [user.id, user.id],
    });

    const connections = res.rows.map((r) => {
      const incoming = String(r.addressee_id) === user.id;
      return {
        id: String(r.id),
        status: String(r.status),
        direction: incoming ? 'incoming' : 'outgoing',
        otherUser: {
          id: incoming ? String(r.requester_id) : String(r.addressee_id),
          username: incoming ? String(r.req_username) : String(r.add_username),
          displayName: incoming ? String(r.req_name) : String(r.add_name),
          avatarUrl: incoming
            ? (r.req_avatar ? String(r.req_avatar) : null)
            : (r.add_avatar ? String(r.add_avatar) : null),
        },
        updatedAt: String(r.updated_at),
      };
    });

    return jsonOk({ connections });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { targetUserId } = connPostSchema.parse(await req.json());
    if (targetUserId === user.id) {
      throw new ApiError(400, 'SELF_CONNECT', 'You are already connected to yourself.');
    }
    if (await isBlockedBetween(user.id, targetUserId)) {
      throw new ApiError(403, 'BLOCKED', 'Cannot send connection request.');
    }

    const db = getDb();
    const existing = await db.execute({
      sql: `SELECT id, status FROM connections
            WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)
            LIMIT 1`,
      args: [user.id, targetUserId, targetUserId, user.id],
    });
    if (existing.rows[0]) {
      throw new ApiError(409, 'ALREADY_EXISTS', 'A connection request already exists.');
    }

    const id = newId('con');
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO connections (id, requester_id, addressee_id, status, created_at, updated_at)
            VALUES (?, ?, ?, 'pending', ?, ?)`,
      args: [id, user.id, targetUserId, nowIso, nowIso],
    });

    await createNotification({
      userId: targetUserId,
      type: 'connection_request',
      title: `${user.displayName} wants to connect`,
      body: `@${user.username} sent you a connection request on KuchBhi.`,
      linkUrl: '/people',
    });

    return jsonOk({ id, status: 'pending' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { connectionId, action } = connPatchSchema.parse(await req.json());
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT * FROM connections WHERE id = ? LIMIT 1`,
      args: [connectionId],
    });
    const row = res.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Connection request not found.');
    if (String(row.addressee_id) !== user.id) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the recipient can respond to this request.');
    }

    const nextStatus = action === 'accept' ? 'accepted' : 'rejected';
    await db.execute({
      sql: `UPDATE connections SET status = ?, updated_at = ? WHERE id = ?`,
      args: [nextStatus, new Date().toISOString(), connectionId],
    });

    if (nextStatus === 'accepted') {
      await createNotification({
        userId: String(row.requester_id),
        type: 'connection_accepted',
        title: `${user.displayName} accepted your request!`,
        body: 'You can now start a conversation anytime.',
        linkUrl: '/messages',
      });
    }

    return jsonOk({ status: nextStatus });
  } catch (err) {
    return jsonError(err);
  }
}
