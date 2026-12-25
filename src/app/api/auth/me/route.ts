import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { jsonOk } from '@/lib/http';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return jsonOk({ user: null, unreadNotifications: 0, unreadMessages: 0 });
  }
  await ensureMigrated();
  const db = getDb();

  const [ntfRes, msgRes] = await Promise.all([
    db.execute({
      sql: `SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0`,
      args: [user.id],
    }),
    db.execute({
      sql: `SELECT COUNT(*) AS cnt FROM messages m
            JOIN conversation_participants cp ON cp.conversation_id = m.conversation_id
            WHERE cp.user_id = ? AND m.sender_id <> ? AND m.is_read = 0`,
      args: [user.id, user.id],
    }),
  ]);

  return jsonOk({
    user,
    unreadNotifications: Number(ntfRes.rows[0]?.cnt ?? 0),
    unreadMessages: Number(msgRes.rows[0]?.cnt ?? 0),
  });
}
