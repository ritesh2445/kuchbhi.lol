import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser, requireUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { createNotification } from '@/lib/notifications';
import { newId } from '@/lib/ids';

const sendAskSchema = z.object({
  promptText: z.string().trim().min(3, 'Write at least 3 characters.').max(260),
});

const answerAskSchema = z.object({
  askId: z.string().min(1),
  action: z.enum(['answer', 'dismiss']),
  answerText: z.string().trim().min(1).max(380).optional(),
  publishToFeed: z.boolean().optional().default(true),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await params;
    await ensureMigrated();
    const db = getDb();
    const viewer = await getCurrentUser();

    const profRes = await db.execute({
      sql: `SELECT p.user_id, p.username, p.display_name, p.bio, p.avatar_url,
                   (SELECT COUNT(*) FROM user_follows WHERE following_id = p.user_id) AS followers_count
            FROM user_profiles p
            JOIN users u ON u.id = p.user_id
            WHERE LOWER(p.username) = LOWER(?) AND u.status = 'active'
            LIMIT 1`,
      args: [username],
    });
    const prof = profRes.rows[0];
    if (!prof) {
      throw new ApiError(404, 'USER_NOT_FOUND', `No Ajeeb user found with @${username}.`);
    }

    const recipientId = String(prof.user_id);
    const isOwner = Boolean(viewer && viewer.id === recipientId);

    const asksRes = await db.execute({
      sql: isOwner
        ? `SELECT * FROM anon_asks WHERE recipient_user_id = ? AND status <> 'dismissed' ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 50`
        : `SELECT * FROM anon_asks WHERE recipient_user_id = ? AND status = 'answered' ORDER BY answered_at DESC LIMIT 20`,
      args: [recipientId],
    });

    return jsonOk({
      recipient: {
        userId: recipientId,
        username: String(prof.username),
        displayName: String(prof.display_name),
        bio: String(prof.bio ?? ''),
        avatarUrl: prof.avatar_url ? String(prof.avatar_url) : null,
        followersCount: Number(prof.followers_count ?? 0),
      },
      isOwner,
      asks: asksRes.rows.map((r) => ({
        id: String(r.id),
        promptText: String(r.prompt_text),
        senderHint: String(r.sender_hint ?? 'Anonymous Ghost'),
        answerText: r.answer_text ? String(r.answer_text) : null,
        status: String(r.status),
        createdAt: String(r.created_at),
        answeredAt: r.answered_at ? String(r.answered_at) : null,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`anon-ask:${ip}`, RATE_LIMITS.message);
    const { username } = await params;
    const data = sendAskSchema.parse(await req.json());

    const safety = screenContentForSafety(data.promptText);
    if (!safety.allowed) {
      throw new ApiError(
        400,
        'POLICY_VIOLATION',
        'Keep anonymous asks wild and fun — harassment, doxxing, and threats are blocked.'
      );
    }

    await ensureMigrated();
    const db = getDb();

    const profRes = await db.execute({
      sql: `SELECT p.user_id, p.username FROM user_profiles p JOIN users u ON u.id = p.user_id WHERE LOWER(p.username) = LOWER(?) AND u.status = 'active' LIMIT 1`,
      args: [username],
    });
    const prof = profRes.rows[0];
    if (!prof) {
      throw new ApiError(404, 'USER_NOT_FOUND', `No Ajeeb user found with @${username}.`);
    }

    const recipientId = String(prof.user_id);
    const recipientUsername = String(prof.username);
    const country = req.headers.get('x-vercel-ip-country') || req.headers.get('cf-ipcountry') || '';
    const senderHint = country ? `Anonymous visitor · ${country.toUpperCase()}` : 'Anonymous Ghost';
    const id = newId('ask');
    const nowIso = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO anon_asks (id, recipient_user_id, recipient_username, prompt_text, sender_hint, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
      args: [id, recipientId, recipientUsername, data.promptText, senderHint, nowIso],
    });

    await createNotification({
      userId: recipientId,
      type: 'message_received',
      title: '🎭 New Anonymous Ask in your inbox!',
      body: `"${data.promptText.slice(0, 80)}" — tap to answer & share to your Story!`,
      linkUrl: `/ask/${recipientUsername}`,
    });

    return jsonOk({ sent: true, id }, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { username } = await params;
    if (user.username.toLowerCase() !== username.toLowerCase()) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only answer asks in your own inbox.');
    }

    const data = answerAskSchema.parse(await req.json());
    await ensureMigrated();
    const db = getDb();

    const askRes = await db.execute({
      sql: `SELECT * FROM anon_asks WHERE id = ? AND recipient_user_id = ? LIMIT 1`,
      args: [data.askId, user.id],
    });
    const ask = askRes.rows[0];
    if (!ask) throw new ApiError(404, 'NOT_FOUND', 'Ask not found.');

    const nowIso = new Date().toISOString();
    if (data.action === 'dismiss') {
      await db.execute({
        sql: `UPDATE anon_asks SET status = 'dismissed' WHERE id = ?`,
        args: [data.askId],
      });
      return jsonOk({ dismissed: true });
    }

    if (!data.answerText) {
      throw new ApiError(400, 'ANSWER_REQUIRED', 'Write your answer before posting.');
    }
    const safety = screenContentForSafety(data.answerText);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Answer violates Ajeeb safety guidelines.');
    }

    let answeredPostId: string | null = null;
    if (data.publishToFeed) {
      answeredPostId = newId('pst');
      const combinedBody = `🎭 Q: "${String(ask.prompt_text)}"\n\n💬 A: ${data.answerText}`;
      await db.execute({
        sql: `INSERT INTO social_posts
              (id, user_id, author_handle, is_anonymous, post_type, body, mood_tag, created_at)
              VALUES (?, ?, ?, 0, 'ask_answer', ?, 'Anon Ask', ?)`,
        args: [answeredPostId, user.id, `@${user.username}`, combinedBody, nowIso],
      });
    }

    await db.execute({
      sql: `UPDATE anon_asks
            SET status = 'answered', answer_text = ?, answered_post_id = ?, answered_at = ?
            WHERE id = ?`,
      args: [data.answerText, answeredPostId, nowIso, data.askId],
    });

    return jsonOk({ answered: true, answeredPostId });
  } catch (err) {
    return jsonError(err);
  }
}
