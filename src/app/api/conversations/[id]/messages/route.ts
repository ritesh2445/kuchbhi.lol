import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { messageCreateSchema } from '@/lib/validation';
import { isBlockedBetween } from '@/lib/safety';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser();
    const { id: convId } = await context.params;
    const db = getDb();

    const member = await db.execute({
      sql: `SELECT 1 FROM conversation_participants WHERE conversation_id = ? AND user_id = ? LIMIT 1`,
      args: [convId, user.id],
    });
    if (!member.rows[0]) throw new ApiError(403, 'FORBIDDEN', 'Not a participant in this conversation.');

    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND sender_id <> ? AND is_read = 0`,
      args: [convId, user.id],
    });
    await db.execute({
      sql: `UPDATE conversation_participants SET last_read_at = ? WHERE conversation_id = ? AND user_id = ?`,
      args: [nowIso, convId, user.id],
    });

    const msgs = await db.execute({
      sql: `SELECT m.*, p.username, p.display_name, p.avatar_url
            FROM messages m
            JOIN user_profiles p ON p.user_id = m.sender_id
            WHERE m.conversation_id = ?
            ORDER BY m.created_at ASC
            LIMIT 200`,
      args: [convId],
    });

    return jsonOk({
      messages: msgs.rows.map((r) => ({
        id: String(r.id),
        senderId: String(r.sender_id),
        senderUsername: String(r.username),
        senderName: String(r.display_name),
        senderAvatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        body: String(r.body),
        attachmentUrl: r.attachment_url ? String(r.attachment_url) : null,
        attachmentMime: r.attachment_mime ? String(r.attachment_mime) : null,
        isRead: Number(r.is_read) === 1,
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`msg:${user.id}`, RATE_LIMITS.message);

    const { id: convId } = await context.params;
    const data = messageCreateSchema.parse(await req.json());
    const db = getDb();

    const participants = await db.execute({
      sql: `SELECT user_id FROM conversation_participants WHERE conversation_id = ?`,
      args: [convId],
    });
    const ids = participants.rows.map((r) => String(r.user_id));
    if (!ids.includes(user.id)) throw new ApiError(403, 'FORBIDDEN', 'Not a participant.');

    const otherId = ids.find((id) => id !== user.id);
    if (otherId && (await isBlockedBetween(user.id, otherId))) {
      throw new ApiError(403, 'BLOCKED', 'Messaging is blocked between these users.');
    }

    const msgId = newId('msg');
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO messages (id, conversation_id, sender_id, body, attachment_url, attachment_mime, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      args: [msgId, convId, user.id, data.body, data.attachmentUrl ?? null, data.attachmentMime ?? null, nowIso],
    });
    await db.execute({
      sql: `UPDATE conversations SET last_message_at = ? WHERE id = ?`,
      args: [nowIso, convId],
    });

    if (otherId) {
      await createNotification({
        userId: otherId,
        type: 'message_received',
        title: `New message from ${user.displayName}`,
        body: data.body.slice(0, 100),
        linkUrl: `/messages?conversation=${convId}`,
      });
    }

    return jsonOk({ id: msgId, createdAt: nowIso }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
