import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { canSendDirectMessage } from '@/lib/safety';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

const createConvSchema = z.object({
  recipientId: z.string().min(1),
  taskId: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT
              c.id, c.type, c.task_id, c.last_message_at,
              t.title AS task_title,
              op.user_id AS other_id,
              op.username AS other_username,
              op.display_name AS other_display_name,
              op.avatar_url AS other_avatar_url,
              (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_body,
              (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> ? AND m.is_read = 0) AS unread_count
            FROM conversations c
            JOIN conversation_participants me ON me.conversation_id = c.id AND me.user_id = ?
            JOIN conversation_participants them ON them.conversation_id = c.id AND them.user_id <> ?
            JOIN user_profiles op ON op.user_id = them.user_id
            LEFT JOIN tasks t ON t.id = c.task_id
            ORDER BY c.last_message_at DESC`,
      args: [user.id, user.id, user.id],
    });

    return jsonOk({
      conversations: res.rows.map((r) => ({
        id: String(r.id),
        type: String(r.type),
        taskId: r.task_id ? String(r.task_id) : null,
        taskTitle: r.task_title ? String(r.task_title) : null,
        lastMessageAt: String(r.last_message_at),
        lastMessageBody: r.last_message_body ? String(r.last_message_body) : '',
        unreadCount: Number(r.unread_count ?? 0),
        otherUser: {
          id: String(r.other_id),
          username: String(r.other_username),
          displayName: String(r.other_display_name),
          avatarUrl: r.other_avatar_url ? String(r.other_avatar_url) : null,
        },
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { recipientId, taskId } = createConvSchema.parse(await req.json());

    const perm = await canSendDirectMessage(user.id, recipientId);
    if (!perm.allowed) {
      throw new ApiError(403, 'MESSAGING_RESTRICTED', perm.reason || 'Cannot message this user.');
    }

    const db = getDb();
    // Reuse existing direct/task conversation if present
    const existing = await db.execute({
      sql: `SELECT c.id FROM conversations c
            JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = ?
            JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = ?
            WHERE ${taskId ? 'c.task_id = ?' : "c.type = 'direct'"}
            LIMIT 1`,
      args: taskId ? [user.id, recipientId, taskId] : [user.id, recipientId],
    });
    if (existing.rows[0]) {
      return jsonOk({ id: String(existing.rows[0].id), existing: true });
    }

    const convId = newId('cnv');
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO conversations (id, task_id, type, created_at, last_message_at) VALUES (?, ?, ?, ?, ?)`,
      args: [convId, taskId ?? null, taskId ? 'task' : 'direct', nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, ?)`,
      args: [convId, user.id, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, NULL)`,
      args: [convId, recipientId],
    });

    return jsonOk({ id: convId, existing: false }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
