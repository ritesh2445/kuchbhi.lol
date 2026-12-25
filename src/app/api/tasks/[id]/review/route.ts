import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { reviewCreateSchema } from '@/lib/validation';
import { createNotification } from '@/lib/notifications';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id: taskId } = await context.params;
    const data = reviewCreateSchema.parse(await req.json());
    const db = getDb();

    const res = await db.execute({
      sql: `SELECT t.creator_id, t.title, t.status, a.assignee_id
            FROM tasks t
            JOIN task_assignments a ON a.task_id = t.id
            WHERE t.id = ? LIMIT 1`,
      args: [taskId],
    });
    const row = res.rows[0];
    if (!row) {
      throw new ApiError(404, 'NOT_FOUND', 'Completed assignment not found for this task.');
    }
    if (String(row.status) !== 'completed') {
      throw new ApiError(400, 'NOT_COMPLETED', 'Reviews open once a task is marked completed.');
    }

    const creatorId = String(row.creator_id);
    const assigneeId = String(row.assignee_id);
    if (user.id !== creatorId && user.id !== assigneeId) {
      throw new ApiError(403, 'NOT_PARTICIPANT', 'Only task participants can review each other.');
    }

    const revieweeId = user.id === creatorId ? assigneeId : creatorId;
    const txRes = await db.execute({
      sql: `SELECT id FROM transactions WHERE task_id = ? ORDER BY created_at DESC LIMIT 1`,
      args: [taskId],
    });
    const txId = txRes.rows[0]?.id ? String(txRes.rows[0].id) : null;

    const dup = await db.execute({
      sql: `SELECT id FROM reviews WHERE task_id = ? AND reviewer_id = ? AND reviewee_id = ? LIMIT 1`,
      args: [taskId, user.id, revieweeId],
    });
    if (dup.rows[0]) {
      throw new ApiError(409, 'ALREADY_REVIEWED', 'You already reviewed this task.');
    }

    const reviewId = newId('rev');
    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `INSERT INTO reviews (id, task_id, transaction_id, reviewer_id, reviewee_id, rating, comment, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [reviewId, taskId, txId, user.id, revieweeId, data.rating, data.comment, nowIso],
    });

    // Recompute reviewee average rating & count
    const statsRes = await db.execute({
      sql: `SELECT AVG(rating) AS avg_r, COUNT(*) AS cnt FROM reviews WHERE reviewee_id = ?`,
      args: [revieweeId],
    });
    const avgRating = Math.round(Number(statsRes.rows[0]?.avg_r ?? 0) * 10) / 10;
    const reviewCount = Number(statsRes.rows[0]?.cnt ?? 0);

    await db.execute({
      sql: `UPDATE user_profiles SET avg_rating = ?, review_count = ?, reputation_score = reputation_score + ?, updated_at = ?
            WHERE user_id = ?`,
      args: [avgRating, reviewCount, data.rating >= 4 ? 5 : 0, nowIso, revieweeId],
    });

    await createNotification({
      userId: revieweeId,
      type: 'review_received',
      title: `New ${data.rating}★ review from ${user.displayName}`,
      body: data.comment ? `"${data.comment.slice(0, 120)}"` : `Left a rating for "${String(row.title)}".`,
      linkUrl: `/tasks/${taskId}`,
    });

    return jsonOk({ id: reviewId, avgRating, reviewCount }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
