import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { reportCreateSchema } from '@/lib/validation';
import { assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { logAudit } from '@/lib/audit';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`report:${user.id}`, RATE_LIMITS.report);

    const data = reportCreateSchema.parse(await req.json());
    const db = getDb();
    const id = newId('rep');
    const nowIso = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO reports (id, reporter_id, target_type, target_id, reason, details, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
      args: [id, user.id, data.targetType, data.targetId, data.reason, data.details, nowIso],
    });

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'report.submitted',
      entityType: data.targetType,
      entityId: data.targetId,
      ipAddress: getClientIp(req),
      metadata: { reason: data.reason },
    });

    return jsonOk({ id, status: 'open' }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
