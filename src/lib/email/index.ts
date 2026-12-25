import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { newId } from '../ids';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface EmailSendResult {
  status: 'sent' | 'dev_logged' | 'failed';
  provider: string;
  messageId?: string;
  error?: string;
}

export async function sendEmail(msg: EmailMessage): Promise<EmailSendResult> {
  await ensureMigrated();
  const db = getDb();
  const id = newId('eml');
  const now = new Date().toISOString();
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || 'KuchBhi <noreply@kuchbhi.lol>';

  if (!apiKey) {
    await db.execute({
      sql: `INSERT INTO email_outbox (id, to_email, subject, html_body, text_body, provider, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'dev_outbox', 'dev_logged', ?)`,
      args: [id, msg.to, msg.subject, msg.html, msg.text, now],
    });
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[Email dev_outbox] To: ${msg.to} | Subject: ${msg.subject}\n${msg.text}`);
    }
    return { status: 'dev_logged', provider: 'dev_outbox', messageId: id };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [msg.to],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      }),
    });
    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      throw new Error(data.message || `Resend HTTP ${res.status}`);
    }
    await db.execute({
      sql: `INSERT INTO email_outbox (id, to_email, subject, html_body, text_body, provider, status, provider_message_id, created_at)
            VALUES (?, ?, ?, ?, ?, 'resend', 'sent', ?, ?)`,
      args: [id, msg.to, msg.subject, msg.html, msg.text, data.id ?? null, now],
    });
    return { status: 'sent', provider: 'resend', messageId: data.id };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await db.execute({
      sql: `INSERT INTO email_outbox (id, to_email, subject, html_body, text_body, provider, status, error_message, created_at)
            VALUES (?, ?, ?, ?, ?, 'resend', 'failed', ?, ?)`,
      args: [id, msg.to, msg.subject, msg.html, msg.text, errMsg, now],
    });
    return { status: 'failed', provider: 'resend', error: errMsg };
  }
}

export function renderEmailShell(title: string, bodyHtml: string, ctaLabel?: string, ctaUrl?: string): string {
  const cta =
    ctaLabel && ctaUrl
      ? `<p style="margin:24px 0"><a href="${ctaUrl}" style="display:inline-block;background:#C8FF00;color:#111111;font-weight:800;text-decoration:none;padding:12px 22px;border:2px solid #111111;border-radius:10px;box-shadow:3px 3px 0 #111111">${ctaLabel}</a></p>`
      : '';
  return `<!doctype html><html><body style="background:#FBF8F1;color:#111111;font-family:Inter,Arial,sans-serif;padding:24px">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:2px solid #111111;border-radius:16px;padding:28px;box-shadow:5px 5px 0 #111111">
      <div style="font-weight:900;font-size:20px;letter-spacing:-0.03em;margin-bottom:16px">KUCH<span style="color:#FF4D1F">BHI</span>.LOL</div>
      <h1 style="font-size:22px;margin:0 0 12px">${title}</h1>
      <div style="font-size:15px;line-height:1.55;color:#27272A">${bodyHtml}</div>
      ${cta}
      <hr style="border:none;border-top:2px solid #E4E4E7;margin:24px 0" />
      <p style="font-size:12px;color:#71717A;margin:0">Life is boring. KuchBhi isn't. · 18+ Social Task Marketplace</p>
    </div>
  </body></html>`;
}
