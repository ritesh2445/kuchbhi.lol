import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { newId } from './ids';
import { parseJsonObject } from './format';
import { renderEmailShell, sendEmail } from './email';

export type NotificationType =
  | 'application_received'
  | 'application_accepted'
  | 'application_rejected'
  | 'message_received'
  | 'payment_update'
  | 'task_completed'
  | 'task_expired'
  | 'review_received'
  | 'connection_request'
  | 'connection_accepted'
  | 'security_alert';

const PREF_MAP: Partial<Record<NotificationType, string>> = {
  application_received: 'email_applications',
  application_accepted: 'email_applications',
  application_rejected: 'email_applications',
  message_received: 'email_messages',
  payment_update: 'email_payments',
  task_completed: 'email_applications',
  review_received: 'email_applications',
  connection_request: 'email_connections',
  connection_accepted: 'email_connections',
  security_alert: 'email_security',
};

export async function createNotification(input: {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkUrl?: string;
  metadata?: Record<string, unknown>;
  sendEmail?: boolean;
}): Promise<string> {
  await ensureMigrated();
  const db = getDb();
  const id = newId('ntf');
  const now = new Date().toISOString();

  await db.execute({
    sql: `INSERT INTO notifications (id, user_id, type, title, body, link_url, metadata_json, is_read, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    args: [
      id,
      input.userId,
      input.type,
      input.title,
      input.body,
      input.linkUrl ?? null,
      JSON.stringify(input.metadata ?? {}),
      now,
    ],
  });

  if (input.sendEmail !== false) {
    const prefKey = PREF_MAP[input.type];
    if (prefKey) {
      const userRes = await db.execute({
        sql: `SELECT u.email, p.notification_prefs_json
              FROM users u JOIN user_profiles p ON p.user_id = u.id
              WHERE u.id = ? AND u.status = 'active' LIMIT 1`,
        args: [input.userId],
      });
      const row = userRes.rows[0];
      if (row) {
        const prefs = parseJsonObject<Record<string, boolean>>(
          row.notification_prefs_json ? String(row.notification_prefs_json) : null,
          { email_applications: true, email_messages: true, email_payments: true, email_connections: true, email_security: true }
        );
        if (prefs[prefKey] !== false) {
          const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
          const fullUrl = input.linkUrl ? `${baseUrl}${input.linkUrl}` : baseUrl;
          await sendEmail({
            to: String(row.email),
            subject: `[KuchBhi] ${input.title}`,
            text: `${input.title}\n\n${input.body}\n\nOpen: ${fullUrl}`,
            html: renderEmailShell(input.title, `<p>${input.body}</p>`, input.linkUrl ? 'Open on KuchBhi' : undefined, input.linkUrl ? fullUrl : undefined),
          });
        }
      }
    }
  }

  return id;
}
