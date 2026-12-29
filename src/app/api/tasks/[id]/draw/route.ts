import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { hasMinRole, requireUser } from '@/lib/auth';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { createNotification } from '@/lib/notifications';
import { logAudit } from '@/lib/audit';

/**
 * Fair Random Giveaway Winner Picker for Brand / Creator Gift Drops.
 * Free to enter via tagged proof submissions — picks 1 winner cryptographically via crypto.randomInt.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertCsrf(req);
    const actor = await requireUser();
    const { id: taskId } = await params;

    await ensureMigrated();
    const db = getDb();

    const taskRes = await db.execute({
      sql: `SELECT id, creator_id, title, gift_title, giveaway_winner_user_id FROM tasks WHERE id = ? LIMIT 1`,
      args: [taskId],
    });
    const task = taskRes.rows[0];
    if (!task) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(task.creator_id) !== actor.id && !hasMinRole(actor.role, 'moderator')) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the creator can run the giveaway draw.');
    }
    if (task.giveaway_winner_user_id) {
      throw new ApiError(400, 'ALREADY_DRAWN', 'A giveaway winner has already been selected for this drop.');
    }

    // Prefer approved proofs; if none approved yet, draw from pending proofs or applicants
    let entrantsRes = await db.execute({
      sql: `SELECT p.user_id, u.username, u.display_name
            FROM task_proofs p
            JOIN user_profiles u ON u.user_id = p.user_id
            WHERE p.task_id = ? AND p.status = 'approved'`,
      args: [taskId],
    });
    if (entrantsRes.rows.length === 0) {
      entrantsRes = await db.execute({
        sql: `SELECT p.user_id, u.username, u.display_name
              FROM task_proofs p
              JOIN user_profiles u ON u.user_id = p.user_id
              WHERE p.task_id = ? AND p.status <> 'rejected'`,
        args: [taskId],
      });
    }
    if (entrantsRes.rows.length === 0) {
      entrantsRes = await db.execute({
        sql: `SELECT a.applicant_id AS user_id, u.username, u.display_name
              FROM task_applications a
              JOIN user_profiles u ON u.user_id = a.applicant_id
              WHERE a.task_id = ? AND a.status IN ('pending','accepted')`,
        args: [taskId],
      });
    }

    if (entrantsRes.rows.length === 0) {
      throw new ApiError(400, 'NO_ENTRANTS', 'Need at least 1 applicant or proof submission before drawing a winner.');
    }

    const winnerIdx = crypto.randomInt(0, entrantsRes.rows.length);
    const winner = entrantsRes.rows[winnerIdx]!;
    const winnerId = String(winner.user_id);
    const winnerUsername = String(winner.username);
    const nowIso = new Date().toISOString();

    await db.execute({
      sql: `UPDATE tasks
            SET giveaway_winner_user_id = ?, giveaway_drawn_at = ?, updated_at = ?
            WHERE id = ?`,
      args: [winnerId, nowIso, nowIso, taskId],
    });

    // Bonus +100 ⭐ Ajeeb Stars to the giveaway winner!
    await db.execute({
      sql: `UPDATE user_profiles
            SET stars_balance = stars_balance + 100,
                reputation_score = reputation_score + 25,
                updated_at = ?
            WHERE user_id = ?`,
      args: [nowIso, winnerId],
    });

    const giftLabel = task.gift_title ? String(task.gift_title) : 'Creator Giveaway Gift';
    await createNotification({
      userId: winnerId,
      type: 'task_completed',
      title: `🎉 You won the giveaway on "${String(task.title)}"!`,
      body: `You were randomly picked for "${giftLabel}" + 100 bonus ⭐ Ajeeb Stars! Message the creator to claim your gift.`,
      linkUrl: `/tasks/${taskId}`,
    });

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'giveaway.winner_drawn',
      entityType: 'task',
      entityId: taskId,
      ipAddress: getClientIp(req),
      metadata: { winnerId, winnerUsername, entrantCount: entrantsRes.rows.length, giftTitle: giftLabel },
    });

    return jsonOk({
      winnerId,
      winnerUsername,
      winnerDisplayName: String(winner.display_name),
      entrantCount: entrantsRes.rows.length,
      drawnAt: nowIso,
    });
  } catch (err) {
    return jsonError(err);
  }
}
