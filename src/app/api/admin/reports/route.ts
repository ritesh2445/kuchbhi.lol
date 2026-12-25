import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit, logModerationAction } from '@/lib/audit';

const reportPatchSchema = z.object({
  reportId: z.string().min(1),
  status: z.enum(['under_review', 'resolved', 'dismissed']),
  resolutionNote: z.string().trim().max(500).optional().default(''),
});

export async function GET() {
  try {
    await requireRole('support_agent');
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT r.*, p.username AS reporter_username
            FROM reports r
            JOIN user_profiles p ON p.user_id = r.reporter_id
            ORDER BY CASE r.status WHEN 'open' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END, r.created_at DESC
            LIMIT 100`,
      args: [],
    });
    return jsonOk({
      reports: res.rows.map((r) => ({
        id: String(r.id),
        reporterUsername: String(r.reporter_username),
        targetType: String(r.target_type),
        targetId: String(r.target_id),
        reason: String(r.reason),
        details: String(r.details ?? ''),
        status: String(r.status),
        resolutionNote: r.resolution_note ? String(r.resolution_note) : null,
        createdAt: String(r.created_at),
        resolvedAt: r.resolved_at ? String(r.resolved_at) : null,
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const actor = await requireRole('moderator');
    const data = reportPatchSchema.parse(await req.json());
    const db = getDb();
    const existing = await db.execute({ sql: `SELECT target_type, target_id FROM reports WHERE id = ? LIMIT 1`, args: [data.reportId] });
    const row = existing.rows[0];
    if (!row) throw new ApiError(404, 'NOT_FOUND', 'Report not found.');

    const nowIso = new Date().toISOString();
    await db.execute({
      sql: `UPDATE reports
            SET status = ?, assigned_to = ?, resolution_note = ?,
                resolved_at = CASE WHEN ? IN ('resolved','dismissed') THEN ? ELSE NULL END
            WHERE id = ?`,
      args: [data.status, actor.id, data.resolutionNote, data.status, nowIso, data.reportId],
    });

    await logModerationAction({
      actorId: actor.id,
      targetType: String(row.target_type),
      targetId: String(row.target_id),
      action: `report_${data.status}`,
      reason: data.resolutionNote || data.status,
    });
    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: `admin.report_${data.status}`,
      entityType: 'report',
      entityId: data.reportId,
      ipAddress: getClientIp(req),
    });

    return jsonOk({ status: data.status });
  } catch (err) {
    return jsonError(err);
  }
}
