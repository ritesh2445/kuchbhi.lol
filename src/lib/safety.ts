import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';

const PROHIBITED_PATTERNS: Array<{ reason: string; regex: RegExp }> = [
  { reason: 'illegal goods or substances', regex: /\b(buy drugs|sell weed|cocaine|heroin|meth|illegal weapon|fake passport|counterfeit currency|credit card dump|stolen account)\b/i },
  { reason: 'violence, self-harm, or dangerous challenge', regex: /\b(self[- ]?harm|suicide|blackmail|extort|swat someone|doxx|stalk someone|beat up|assault)\b/i },
  { reason: 'non-consensual or exploitative activity', regex: /\b(without their consent|secretly film|upskirt|revenge porn|nude leak|minor|underage|escort service)\b/i },
];

export function screenContentForSafety(text: string): { allowed: boolean; flagReason?: string } {
  for (const rule of PROHIBITED_PATTERNS) {
    if (rule.regex.test(text)) {
      return { allowed: false, flagReason: rule.reason };
    }
  }
  return { allowed: true };
}

export async function isBlockedBetween(userA: string, userB: string): Promise<boolean> {
  if (!userA || !userB || userA === userB) return false;
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT 1 FROM user_blocks
          WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
          LIMIT 1`,
    args: [userA, userB, userB, userA],
  });
  return res.rows.length > 0;
}

export async function areConnected(userA: string, userB: string): Promise<boolean> {
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT 1 FROM connections
          WHERE status = 'accepted'
            AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))
          LIMIT 1`,
    args: [userA, userB, userB, userA],
  });
  return res.rows.length > 0;
}

export async function shareTaskRelationship(userA: string, userB: string): Promise<boolean> {
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT 1 FROM tasks t
          JOIN task_applications a ON a.task_id = t.id
          WHERE (t.creator_id = ? AND a.applicant_id = ?)
             OR (t.creator_id = ? AND a.applicant_id = ?)
          LIMIT 1`,
    args: [userA, userB, userB, userA],
  });
  return res.rows.length > 0;
}

export async function canSendDirectMessage(
  senderId: string,
  recipientId: string
): Promise<{ allowed: boolean; reason?: string }> {
  if (senderId === recipientId) {
    return { allowed: false, reason: 'You cannot message yourself.' };
  }
  if (await isBlockedBetween(senderId, recipientId)) {
    return { allowed: false, reason: 'Messaging is unavailable between these accounts.' };
  }
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT u.status, p.allow_messages_from
          FROM users u
          JOIN user_profiles p ON p.user_id = u.id
          WHERE u.id = ? LIMIT 1`,
    args: [recipientId],
  });
  const row = res.rows[0];
  if (!row || row.status !== 'active') {
    return { allowed: false, reason: 'Recipient account is unavailable.' };
  }
  const policy = String(row.allow_messages_from || 'everyone');
  if (policy === 'everyone') return { allowed: true };
  if (policy === 'connections') {
    const ok = await areConnected(senderId, recipientId);
    return ok ? { allowed: true } : { allowed: false, reason: 'This user only accepts messages from connections.' };
  }
  const shared = (await shareTaskRelationship(senderId, recipientId)) || (await areConnected(senderId, recipientId));
  return shared
    ? { allowed: true }
    : { allowed: false, reason: 'This user only accepts messages from task participants or connections.' };
}
