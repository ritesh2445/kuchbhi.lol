export const PUBLIC_LIFECYCLE_DAYS = 7;
export const PUBLIC_LIFECYCLE_MS = PUBLIC_LIFECYCLE_DAYS * 24 * 60 * 60 * 1000;

export type TaskStatus =
  | 'draft'
  | 'active'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'removed';

const ALLOWED_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  draft: ['active', 'cancelled', 'removed'],
  active: ['in_progress', 'completed', 'cancelled', 'expired', 'removed'],
  in_progress: ['completed', 'cancelled', 'removed'],
  completed: ['removed'],
  cancelled: ['removed'],
  expired: ['removed'],
  removed: [],
};

export function canTransitionTaskStatus(from: TaskStatus, to: TaskStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Computes the strict 7-day public expiry timestamp.
 * If the creator supplies an earlier deadline, we honor the earlier deadline.
 * If the deadline exceeds 7 days (or is omitted), public discoverability is capped at 7 days.
 */
export function computePublicExpiresAt(
  publishedAt: Date,
  requestedDeadlineIso?: string | null
): string {
  const maxExpiry = new Date(publishedAt.getTime() + PUBLIC_LIFECYCLE_MS);
  if (!requestedDeadlineIso) return maxExpiry.toISOString();

  const deadline = new Date(requestedDeadlineIso);
  if (Number.isNaN(deadline.getTime())) return maxExpiry.toISOString();

  // Enforce a sensible minimum of 1 hour from publish
  const minExpiry = new Date(publishedAt.getTime() + 60 * 60 * 1000);
  if (deadline < minExpiry) return minExpiry.toISOString();

  return deadline < maxExpiry ? deadline.toISOString() : maxExpiry.toISOString();
}

export function isTaskExpired(status: string, expiresAtIso: string | null | undefined, now = new Date()): boolean {
  if (status === 'expired') return true;
  if (status !== 'active') return false;
  if (!expiresAtIso) return false;
  return new Date(expiresAtIso).getTime() <= now.getTime();
}
