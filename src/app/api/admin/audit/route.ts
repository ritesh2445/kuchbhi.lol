import { requireRole } from '@/lib/auth';
import { getDb } from '@/db/client';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    await requireRole('admin');
    const db = getDb();
    const [logsRes, modRes] = await Promise.all([
      db.execute(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 120`),
      db.execute(`SELECT m.*, p.username AS actor_username
                  FROM moderation_actions m
                  JOIN user_profiles p ON p.user_id = m.actor_id
                  ORDER BY m.created_at DESC LIMIT 60`),
    ]);

    return jsonOk({
      auditLogs: logsRes.rows.map((r) => ({
        id: String(r.id),
        actorId: r.actor_id ? String(r.actor_id) : null,
        actorRole: r.actor_role ? String(r.actor_role) : null,
        action: String(r.action),
        entityType: String(r.entity_type),
        entityId: r.entity_id ? String(r.entity_id) : null,
        ipAddress: r.ip_address ? String(r.ip_address) : null,
        metadataJson: String(r.metadata_json ?? '{}'),
        createdAt: String(r.created_at),
      })),
      moderationActions: modRes.rows.map((r) => ({
        id: String(r.id),
        actorUsername: String(r.actor_username),
        targetType: String(r.target_type),
        targetId: String(r.target_id),
        action: String(r.action),
        reason: String(r.reason),
        createdAt: String(r.created_at),
      })),
    });
  } catch (err) {
    return jsonError(err);
  }
}
