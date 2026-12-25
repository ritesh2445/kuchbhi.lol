import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { assertCsrf, jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 60`,
      args: [user.id],
    });
    return jsonOk({
      notifications: res.rows.map((r) => ({
        id: String(r.id),
        type: String(r.type),
        title: String(r.title),
        body: String(r.body),
        linkUrl: r.link_url ? String(r.link_url) : null,
        isRead: Number(r.is_read) === 1,
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const body = (await req.json().catch(() => ({}))) as { id?: string };
    const db = getDb();
    if (body.id) {
      await db.execute({
        sql: `UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`,
        args: [body.id, user.id],
      });
    } else {
      await db.execute({
        sql: `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`,
        args: [user.id],
      });
    }
    return jsonOk({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
