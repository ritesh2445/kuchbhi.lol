import { NextRequest } from 'next/server';
import { getCurrentUser, hasMinRole, requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { getTaskDetailById } from '@/lib/tasks';
import { canTransitionTaskStatus, isTaskExpired, type TaskStatus } from '@/lib/lifecycle';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const viewer = await getCurrentUser();
    const task = await getTaskDetailById(id, viewer?.id ?? null);
    if (!task) {
      throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    }

    const db = getDb();
    const isCreator = viewer?.id === task.creator.id;
    const isStaff = viewer ? hasMinRole(viewer.role, 'moderator') : false;

    if (task.status === 'removed' && !isStaff && !isCreator) {
      throw new ApiError(404, 'NOT_FOUND', 'Task is no longer available.');
    }
    if (task.status === 'draft' && !isCreator && !isStaff) {
      throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    }

    // Best-effort view increment
    await db.execute({
      sql: `UPDATE tasks SET views_count = views_count + 1 WHERE id = ?`,
      args: [id],
    });

    // Load assignment if exists
    const assignRes = await db.execute({
      sql: `SELECT a.*, p.username, p.display_name, p.avatar_url
            FROM task_assignments a
            JOIN user_profiles p ON p.user_id = a.assignee_id
            WHERE a.task_id = ? LIMIT 1`,
      args: [id],
    });
    const aRow = assignRes.rows[0];
    const assignment = aRow
      ? {
          id: String(aRow.id),
          applicationId: String(aRow.application_id),
          assigneeId: String(aRow.assignee_id),
          assigneeUsername: String(aRow.username),
          assigneeDisplayName: String(aRow.display_name),
          assigneeAvatarUrl: aRow.avatar_url ? String(aRow.avatar_url) : null,
          status: String(aRow.status),
          completionNote: aRow.completion_note ? String(aRow.completion_note) : null,
          completionMediaUrl: aRow.completion_media_url ? String(aRow.completion_media_url) : null,
          submittedAt: aRow.submitted_at ? String(aRow.submitted_at) : null,
          confirmedAt: aRow.confirmed_at ? String(aRow.confirmed_at) : null,
        }
      : null;

    // Applications: creator & staff see all; applicant sees their own
    let applications: Array<Record<string, unknown>> = [];
    if (isCreator || isStaff) {
      const appsRes = await db.execute({
        sql: `SELECT a.*, p.username, p.display_name, p.avatar_url, p.avg_rating, p.completed_tasks_count
              FROM task_applications a
              JOIN user_profiles p ON p.user_id = a.applicant_id
              WHERE a.task_id = ?
              ORDER BY a.created_at DESC`,
        args: [id],
      });
      applications = appsRes.rows.map((r) => ({
        id: String(r.id),
        applicantId: String(r.applicant_id),
        username: String(r.username),
        displayName: String(r.display_name),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        avgRating: Number(r.avg_rating ?? 0),
        completedTasksCount: Number(r.completed_tasks_count ?? 0),
        pitch: String(r.pitch),
        proposedAmountMinor: r.proposed_amount_minor !== null ? Number(r.proposed_amount_minor) : null,
        status: String(r.status),
        createdAt: String(r.created_at),
      }));
    } else if (viewer) {
      const myApp = await db.execute({
        sql: `SELECT * FROM task_applications WHERE task_id = ? AND applicant_id = ? LIMIT 1`,
        args: [id, viewer.id],
      });
      if (myApp.rows[0]) {
        const r = myApp.rows[0];
        applications = [
          {
            id: String(r.id),
            applicantId: String(r.applicant_id),
            pitch: String(r.pitch),
            proposedAmountMinor: r.proposed_amount_minor !== null ? Number(r.proposed_amount_minor) : null,
            status: String(r.status),
            createdAt: String(r.created_at),
          },
        ];
      }
    }

    // Transaction visible only to payer, payee, or staff
    let transaction: Record<string, unknown> | null = null;
    if (viewer) {
      const txRes = await db.execute({
        sql: `SELECT * FROM transactions WHERE task_id = ? ORDER BY created_at DESC LIMIT 1`,
        args: [id],
      });
      const tx = txRes.rows[0];
      if (
        tx &&
        (String(tx.payer_id) === viewer.id ||
          String(tx.payee_id) === viewer.id ||
          hasMinRole(viewer.role, 'support_agent'))
      ) {
        transaction = {
          id: String(tx.id),
          provider: String(tx.provider),
          providerOrderId: String(tx.provider_order_id),
          grossAmountMinor: Number(tx.gross_amount_minor),
          commissionRateBps: Number(tx.commission_rate_bps),
          commissionAmountMinor: Number(tx.commission_amount_minor),
          netAmountMinor: Number(tx.net_amount_minor),
          currency: String(tx.currency),
          status: String(tx.status),
          paidAt: tx.paid_at ? String(tx.paid_at) : null,
          settledAt: tx.settled_at ? String(tx.settled_at) : null,
        };
      }
    }

    // Reviews for this task
    const revRes = await db.execute({
      sql: `SELECT r.*, p.username AS reviewer_username, p.display_name AS reviewer_name
            FROM reviews r JOIN user_profiles p ON p.user_id = r.reviewer_id
            WHERE r.task_id = ? ORDER BY r.created_at DESC`,
      args: [id],
    });
    const reviews = revRes.rows.map((r) => ({
      id: String(r.id),
      reviewerId: String(r.reviewer_id),
      revieweeId: String(r.reviewee_id),
      reviewerUsername: String(r.reviewer_username),
      reviewerName: String(r.reviewer_name),
      rating: Number(r.rating),
      comment: String(r.comment ?? ''),
      createdAt: String(r.created_at),
    }));

    const extraRes = await db.execute({
      sql: `SELECT t.priority_tier, t.gift_title, t.stars_reward, t.giveaway_drawn_at, w.username AS winner_username
            FROM tasks t
            LEFT JOIN user_profiles w ON w.user_id = t.giveaway_winner_user_id
            WHERE t.id = ? LIMIT 1`,
      args: [id],
    });
    const extra = extraRes.rows[0];

    return jsonOk({
      task: {
        ...task,
        priorityTier: Number(extra?.priority_tier ?? 0),
        giftTitle: extra?.gift_title ? String(extra.gift_title) : null,
        starsReward: Number(extra?.stars_reward ?? 25),
        giveawayWinnerUsername: extra?.winner_username ? String(extra.winner_username) : null,
        giveawayDrawnAt: extra?.giveaway_drawn_at ? String(extra.giveaway_drawn_at) : null,
        isExpired: isTaskExpired(task.status, task.expiresAt),
      },
      assignment,
      applications,
      transaction,
      reviews,
      isCreator,
      isAssignee: Boolean(viewer && assignment && assignment.assigneeId === viewer.id),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const { id } = await context.params;
    const body = (await req.json()) as { status?: TaskStatus; title?: string; description?: string };
    const db = getDb();

    const existing = await db.execute({
      sql: `SELECT creator_id, status FROM tasks WHERE id = ? LIMIT 1`,
      args: [id],
    });
    const row = existing.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Task not found.');
    if (String(row.creator_id) !== user.id && !hasMinRole(user.role, 'moderator')) {
      throw new ApiError(403, 'FORBIDDEN', 'You can only edit your own tasks.');
    }

    const currentStatus = String(row.status) as TaskStatus;
    if (body.status && body.status !== currentStatus) {
      if (!canTransitionTaskStatus(currentStatus, body.status)) {
        throw new ApiError(400, 'INVALID_TRANSITION', `Cannot move task from ${currentStatus} to ${body.status}.`);
      }
      await db.execute({
        sql: `UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?`,
        args: [body.status, new Date().toISOString(), id],
      });
      await logAudit({
        actorId: user.id,
        actorRole: user.role,
        action: 'task.status_changed',
        entityType: 'task',
        entityId: id,
        ipAddress: getClientIp(req),
        metadata: { from: currentStatus, to: body.status },
      });
    }

    return jsonOk({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
