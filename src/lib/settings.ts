import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { parseJsonObject } from './format';

export interface FeatureFlags {
  surprise_me: boolean;
  dating_category: boolean;
  google_oauth: boolean;
  ai_recommendations: boolean;
  community_leaderboards: boolean;
  task_collections: boolean;
  group_tasks: boolean;
  verified_creators: boolean;
  memberships: boolean;
  referrals: boolean;
  sponsored_tasks: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  surprise_me: true,
  dating_category: true,
  google_oauth: false,
  ai_recommendations: false,
  community_leaderboards: false,
  task_collections: false,
  group_tasks: false,
  verified_creators: false,
  memberships: false,
  referrals: false,
  sponsored_tasks: false,
};

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT value_json FROM platform_settings WHERE key = ? LIMIT 1`,
    args: [key],
  });
  const row = res.rows[0];
  if (!row) return fallback;
  try {
    return JSON.parse(String(row.value_json)) as T;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown, updatedBy: string): Promise<void> {
  await ensureMigrated();
  const db = getDb();
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value_json, updated_by, updated_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET
            value_json = excluded.value_json,
            updated_by = excluded.updated_by,
            updated_at = excluded.updated_at`,
    args: [key, JSON.stringify(value), updatedBy, new Date().toISOString()],
  });
}

export async function getCommissionRateBps(): Promise<number> {
  const val = await getSetting<number>('commission_rate_bps', Number(process.env.DEFAULT_COMMISSION_RATE_BPS || 1500));
  if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > 5000) return 1500;
  return Math.round(val);
}

export async function getFeatureFlags(): Promise<FeatureFlags> {
  const raw = await getSetting<Record<string, unknown>>('feature_flags', {});
  return {
    ...DEFAULT_FEATURE_FLAGS,
    ...parseJsonObject<Partial<FeatureFlags>>(JSON.stringify(raw), {}),
    google_oauth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  };
}

export async function getHomepageAnnouncement(): Promise<{
  enabled: boolean;
  text: string;
  ctaLabel: string;
  ctaHref: string;
}> {
  return getSetting('homepage_announcement', {
    enabled: true,
    text: "INDIA'S 7-DAY CHAOTIC BOUNTY BOARD · DROP A ₹199+ TASK OR SPONSOR A VIRAL CHALLENGE.",
    ctaLabel: 'Boost a drop',
    ctaHref: '/sponsor',
  });
}
