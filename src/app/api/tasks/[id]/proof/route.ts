import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { hasMinRole, requireUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { createNotification } from '@/lib/notifications';
import { newId } from '@/lib/ids';

const submitProofSchema = z.object({
  postUrl: z
    .string()
    .trim()
    .url('Paste a valid https:// link to your Instagram, X, or YouTube post.')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'Only http/https links allowed.'),
  caption: z.string().trim().max(240).optional().default(''),
  taggedBrand: z.boolean().optional().default(true),
});

const reviewProofSchema = z.object({
  proofId: z.string().min(1),
  action: z.enum(['approve', 'reject']),
});

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: taskId } = await params;
    await ensureMigrated();
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT p.*, u.username, u.display_name, u.avatar_url
            FROM task_proofs p
            JOIN user_profiles u ON u.user_id = p.user_id
            WHERE p.task_id = ?
            ORDER BY p.created_at DESC
            LIMIT 100`,
      args: [taskId],
    });

    return jsonOk({
      proofs: res.rows.map((r) => ({
        id: String(r.id),
        taskId: String(r.task_id),
        userId: String(r.user_id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        postUrl: String(r.post_url),
        caption: String(r.caption ?? ''),
        taggedBrand: Number(r.tagged_brand ?? 1) === 1,
        status: String(r.status),
        starsAwarded: Number(r.stars_awarded ?? 0),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`proof:${user.id}:${getClientIp(req)}`, RATE_LIMITS.message);
    const { id: taskId } = await params;

    const data = submitProofSchema.parse(await req.json());
    const safety = screenContentForSafety(`${data.postUrl} ${data.caption}`);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Submission violates Ajeeb safety guidelines.');
    }

    await ensureMigrated();
    const db = getDb();

    const taskRes = await db.execute({
      sql: `SELECT id, creator_id, title, status, stars_reward FROM tasks WHERE id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(task.status) !== 'active') {
      throw new ApiError(400, 'TASK_CLOSED', 'This drop is no longer accepting proof submissions.');
    }

    const nowIso = new Date().toISOString();
    const id = newId('prf');

    await db.execute({
      sql: `INSERT INTO task_proofs (id, task_id, user_id, post_url, caption, tagged_brand, status, stars_awarded, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?)
            ON CONFLICT(task_id, user_id) DO UPDATE SET
              post_url = excluded.post_url,
              caption = excluded.caption,
              tagged_brand = excluded.tagged_brand,
              status = 'pending',
              created_at = excluded.created_at`,
      args: [id, taskId, user.id, data.postUrl, data.caption, data.taggedBrand ? 1 : 0, nowIso],
    });

    if (String(task.creator_id) !== user.id) {
      await createNotification({
        userId: String(task.creator_id),
        type: 'application_received',
        title: `@${user.username} tagged & submitted proof!`,
        body: `Review their entry on "${String(task.title)}" to award ⭐ Ajeeb Stars and include them in the gift draw.`,
        linkUrl: `/tasks/${taskId}`,
      });
    }

    return jsonOk({ submitted: true, status: 'pending' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertCsrf(req);
    const actor = await requireUser();
    const { id: taskId } = await params;
    const data = reviewProofSchema.parse(await req.json());

    await ensureMigrated();
    const db = getDb();

    const taskRes = await db.execute({
      sql: `SELECT id, creator_id, title, stars_reward FROM tasks WHERE id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(task.creator_id) !== actor.id && !hasMinRole(actor.role, 'moderator')) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the drop creator can approve entries.');
    }

    const proofRes = await db.execute({
      sql: `SELECT * FROM task_proofs WHERE id = ? AND task_id = ? LIMIT 1`,
      args: [data.proofId, taskId],
    });
    const proof = proofRes.rows[0];
    if (!proof) throw new ApiError(404, 'NOT_FOUND', 'Proof submission not found.');

    const nowIso = new Date().toISOString();
    const starsToAward = data.action === 'approve' ? Math.max(10, Number(task.stars_reward ?? 25)) : 0;
    const alreadyApproved = String(proof.status) === 'approved';

    await db.execute({
      sql: `UPDATE task_proofs
            SET status = ?, stars_awarded = ?, reviewed_at = ?
            WHERE id = ?`,
      args: [data.action === 'approve' ? 'approved' : 'rejected', starsToAward, nowIso, data.proofId],
    });

    if (data.action === 'approve' && !alreadyApproved) {
      await db.execute({
        sql: `UPDATE user_profiles
              SET stars_balance = stars_balance + ?,
                  reputation_score = reputation_score + 10,
                  updated_at = ?
              WHERE user_id = ?`,
        args: [starsToAward, nowIso, String(proof.user_id)],
      });

      await createNotification({
        userId: String(proof.user_id),
        type: 'task_completed',
        title: `You earned +${starsToAward} ⭐ Ajeeb Stars!`,
        body: `Your tagged proof on "${String(task.title)}" was verified. You're officially entered in any gift draw!`,
        linkUrl: `/tasks/${taskId}`,
      });
    }

    return jsonOk({ status: data.action === 'approve' ? 'approved' : 'rejected', starsAwarded: starsToAward });
  } catch (err) {
    return jsonError(err);
  }
}
