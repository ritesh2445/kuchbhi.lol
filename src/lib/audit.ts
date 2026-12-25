import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { newId } from './ids';

export interface AuditInput {
  actorId?: string | null;
  actorRole?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}

export async function logAudit(input: AuditInput): Promise<void> {
  await ensureMigrated();
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, ip_address, metadata_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      newId('aud'),
      input.actorId ?? null,
      input.actorRole ?? null,
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.ipAddress ?? null,
      JSON.stringify(input.metadata ?? {}),
      new Date().toISOString(),
    ],
  });
}

export async function logModerationAction(input: {
  actorId: string;
  targetType: string;
  targetId: string;
  action: string;
  reason: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await ensureMigrated();
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO moderation_actions (id, actor_id, target_type, target_id, action, reason, metadata_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      newId('mod'),
      input.actorId,
      input.targetType,
      input.targetId,
      input.action,
      input.reason,
      JSON.stringify(input.metadata ?? {}),
      new Date().toISOString(),
    ],
  });
}
