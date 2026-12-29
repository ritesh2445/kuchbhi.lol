import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { parseJsonArray } from './format';

export interface TaskCardItem {
  id: string;
  title: string;
  description: string;
  taskType: 'paid' | 'free';
  rewardAmountMinor: number;
  currency: string;
  locationMode: 'remote' | 'in_person' | 'hybrid';
  city: string;
  region: string;
  country: string;
  visibility: 'public' | 'restricted';
  consentRequired: boolean;
  status: string;
  isFeatured: boolean;
  priorityTier: number;
  giftTitle: string | null;
  starsReward: number;
  isDemoSeed: boolean;
  publishedAt: string | null;
  expiresAt: string | null;
  applicationsCount: number;
  viewsCount: number;
  category: {
    id: string;
    slug: string;
    name: string;
    color: string;
    icon: string;
    isSensitiveOptIn: boolean;
  };
  creator: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl: string | null;
    avgRating: number;
    completedTasksCount: number;
  };
  coverImageUrl: string | null;
  isSaved?: boolean;
}

export interface TaskFilterParams {
  q?: string;
  category?: string;
  type?: 'all' | 'paid' | 'free';
  city?: string;
  country?: string;
  locationMode?: 'all' | 'remote' | 'in_person' | 'hybrid';
  minRewardMinor?: number;
  maxRewardMinor?: number;
  sort?: 'trending' | 'newest' | 'reward_high' | 'expiring_soon' | 'recommended';
  featuredOnly?: boolean;
  includeDatingOptIn?: boolean;
  viewerId?: string | null;
  limit?: number;
  offset?: number;
}

let categoriesCache: {
  at: number;
  data: Array<{
    id: string;
    slug: string;
    name: string;
    description: string;
    icon: string;
    color: string;
    isSensitiveOptIn: boolean;
    isActive: boolean;
    sortOrder: number;
  }>;
} | null = null;

export async function listCategories(includeInactive = false) {
  if (!includeInactive && categoriesCache && Date.now() - categoriesCache.at < 60_000) {
    return categoriesCache.data;
  }
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute(
    includeInactive
      ? `SELECT * FROM task_categories ORDER BY sort_order ASC, name ASC`
      : `SELECT * FROM task_categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC`
  );
  const mapped = res.rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description ?? ''),
    icon: String(r.icon ?? 'sparkles'),
    color: String(r.color ?? '#C8FF00'),
    isSensitiveOptIn: Number(r.is_sensitive_opt_in) === 1,
    isActive: Number(r.is_active) === 1,
    sortOrder: Number(r.sort_order ?? 0),
  }));
  if (!includeInactive) {
    categoriesCache = { at: Date.now(), data: mapped };
  }
  return mapped;
}

function mapTaskRow(r: Record<string, unknown>): TaskCardItem {
  return {
    id: String(r.id),
    title: String(r.title),
    description: String(r.description),
    taskType: String(r.task_type) as 'paid' | 'free',
    rewardAmountMinor: Number(r.reward_amount_minor ?? 0),
    currency: String(r.currency ?? 'INR'),
    locationMode: String(r.location_mode) as 'remote' | 'in_person' | 'hybrid',
    city: String(r.city ?? ''),
    region: String(r.region ?? ''),
    country: String(r.country ?? 'IN'),
    visibility: String(r.visibility) as 'public' | 'restricted',
    consentRequired: Number(r.consent_required) === 1,
    status: String(r.status),
    isFeatured: Number(r.is_featured) === 1,
    priorityTier: Number(r.priority_tier ?? 0),
    giftTitle: r.gift_title ? String(r.gift_title) : null,
    starsReward: Number(r.stars_reward ?? 25),
    isDemoSeed: Number(r.is_demo_seed) === 1,
    publishedAt: r.published_at ? String(r.published_at) : null,
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    applicationsCount: Number(r.applications_count ?? 0),
    viewsCount: Number(r.views_count ?? 0),
    category: {
      id: String(r.category_id),
      slug: String(r.category_slug),
      name: String(r.category_name),
      color: String(r.category_color ?? '#C8FF00'),
      icon: String(r.category_icon ?? 'sparkles'),
      isSensitiveOptIn: Number(r.category_sensitive) === 1,
    },
    creator: {
      id: String(r.creator_id),
      username: String(r.creator_username),
      displayName: String(r.creator_display_name),
      avatarUrl: r.creator_avatar_url ? String(r.creator_avatar_url) : null,
      avgRating: Number(r.creator_avg_rating ?? 0),
      completedTasksCount: Number(r.creator_completed_count ?? 0),
    },
    coverImageUrl: r.cover_image_url ? String(r.cover_image_url) : null,
    isSaved: r.is_saved !== undefined ? Number(r.is_saved) === 1 : undefined,
  };
}

export async function queryActiveTasks(params: TaskFilterParams = {}): Promise<{
  tasks: TaskCardItem[];
  total: number;
  hasMore: boolean;
}> {
  await ensureMigrated();
  const db = getDb();
  const nowIso = new Date().toISOString();
  const limit = Math.min(Math.max(params.limit ?? 18, 1), 60);
  const offset = Math.max(params.offset ?? 0, 0);

  const conditions: string[] = [
    `t.status = 'active'`,
    `t.visibility = 'public'`,
    `u.status = 'active'`,
    `(t.expires_at IS NULL OR t.expires_at > ?)`,
  ];
  const args: Array<string | number | null> = [nowIso];

  if (!params.includeDatingOptIn) {
    conditions.push(`c.is_sensitive_opt_in = 0`);
  }

  if (params.featuredOnly) {
    conditions.push(`t.is_featured = 1`);
  }

  if (params.q && params.q.trim()) {
    const like = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(`(LOWER(t.title) LIKE ? OR LOWER(t.description) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(t.city) LIKE ?)`);
    args.push(like, like, like, like);
  }

  if (params.category && params.category !== 'all') {
    conditions.push(`(c.slug = ? OR c.id = ?)`);
    args.push(params.category, params.category);
  }

  if (params.type && params.type !== 'all') {
    conditions.push(`t.task_type = ?`);
    args.push(params.type);
  }

  if (params.locationMode && params.locationMode !== 'all') {
    conditions.push(`t.location_mode = ?`);
    args.push(params.locationMode);
  }

  if (params.city && params.city.trim()) {
    conditions.push(`LOWER(t.city) LIKE ?`);
    args.push(`%${params.city.trim().toLowerCase()}%`);
  }

  if (params.country && params.country.trim()) {
    conditions.push(`UPPER(t.country) = ?`);
    args.push(params.country.trim().toUpperCase());
  }

  if (typeof params.minRewardMinor === 'number' && params.minRewardMinor > 0) {
    conditions.push(`t.reward_amount_minor >= ?`);
    args.push(params.minRewardMinor);
  }

  if (typeof params.maxRewardMinor === 'number' && params.maxRewardMinor > 0) {
    conditions.push(`t.reward_amount_minor <= ?`);
    args.push(params.maxRewardMinor);
  }

  let orderBy = `(t.priority_tier * 250 + t.is_featured * 100 + t.applications_count * 12 + t.views_count * 0.5) DESC, t.published_at DESC`;
  if (params.sort === 'newest') orderBy = `t.priority_tier DESC, t.published_at DESC`;
  if (params.sort === 'reward_high') orderBy = `t.reward_amount_minor DESC, t.published_at DESC`;
  if (params.sort === 'expiring_soon') orderBy = `t.expires_at ASC`;
  if (params.sort === 'recommended') {
    // Boost based on viewer interests if signed in
    if (params.viewerId) {
      const profRes = await db.execute({
        sql: `SELECT interests_json, location_city FROM user_profiles WHERE user_id = ? LIMIT 1`,
        args: [params.viewerId],
      });
      const interests = parseJsonArray<string>(profRes.rows[0]?.interests_json ? String(profRes.rows[0].interests_json) : null);
      const city = String(profRes.rows[0]?.location_city ?? '').toLowerCase();
      if (interests.length > 0 || city) {
        const boostParts: string[] = [`t.is_featured * 40`, `t.applications_count * 8`];
        if (city) {
          boostParts.push(`CASE WHEN LOWER(t.city) = ${JSON.stringify(city).replace(/"/g, "'")} THEN 30 ELSE 0 END`);
        }
        // Safe parameterized match not needed since we sanitize to alnum
        const safeTerms = interests.map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean).slice(0, 5);
        for (const term of safeTerms) {
          boostParts.push(`CASE WHEN LOWER(t.title || ' ' || c.name) LIKE '%${term}%' THEN 25 ELSE 0 END`);
        }
        orderBy = `(${boostParts.join(' + ')}) DESC, t.published_at DESC`;
      }
    }
  }

  const whereClause = conditions.join(' AND ');

  const countRes = await db.execute({
    sql: `SELECT COUNT(*) AS cnt
          FROM tasks t
          JOIN task_categories c ON c.id = t.category_id
          JOIN users u ON u.id = t.creator_id
          WHERE ${whereClause}`,
    args,
  });
  const total = Number(countRes.rows[0]?.cnt ?? 0);

  const savedSelect = params.viewerId
    ? `, (SELECT 1 FROM saved_tasks st WHERE st.task_id = t.id AND st.user_id = ?) AS is_saved`
    : `, 0 AS is_saved`;
  const selectArgs = params.viewerId ? [params.viewerId, ...args, limit, offset] : [...args, limit, offset];

  const dataRes = await db.execute({
    sql: `SELECT
            t.*,
            c.slug AS category_slug,
            c.name AS category_name,
            c.color AS category_color,
            c.icon AS category_icon,
            c.is_sensitive_opt_in AS category_sensitive,
            p.username AS creator_username,
            p.display_name AS creator_display_name,
            p.avatar_url AS creator_avatar_url,
            p.avg_rating AS creator_avg_rating,
            p.completed_tasks_count AS creator_completed_count,
            (SELECT tm.public_url FROM task_media tm WHERE tm.task_id = t.id ORDER BY tm.sort_order ASC LIMIT 1) AS cover_image_url
            ${savedSelect}
          FROM tasks t
          JOIN task_categories c ON c.id = t.category_id
          JOIN users u ON u.id = t.creator_id
          JOIN user_profiles p ON p.user_id = u.id
          WHERE ${whereClause}
          ORDER BY ${orderBy}
          LIMIT ? OFFSET ?`,
    args: selectArgs,
  });

  const tasks = dataRes.rows.map((r) => mapTaskRow(r as unknown as Record<string, unknown>));
  return {
    tasks,
    total,
    hasMore: offset + tasks.length < total,
  };
}

export async function getTaskDetailById(taskId: string, viewerId?: string | null) {
  await ensureMigrated();
  const db = getDb();
  const res = await db.execute({
    sql: `SELECT
            t.*,
            c.slug AS category_slug,
            c.name AS category_name,
            c.color AS category_color,
            c.icon AS category_icon,
            c.is_sensitive_opt_in AS category_sensitive,
            p.username AS creator_username,
            p.display_name AS creator_display_name,
            p.avatar_url AS creator_avatar_url,
            p.avg_rating AS creator_avg_rating,
            p.review_count AS creator_review_count,
            p.completed_tasks_count AS creator_completed_count,
            p.bio AS creator_bio,
            p.location_city AS creator_city
          FROM tasks t
          JOIN task_categories c ON c.id = t.category_id
          JOIN users u ON u.id = t.creator_id
          JOIN user_profiles p ON p.user_id = u.id
          WHERE t.id = ? LIMIT 1`,
    args: [taskId],
  });
  const row = res.rows[0];
  if (!row) return null;

  const mediaRes = await db.execute({
    sql: `SELECT id, storage_key, public_url, mime_type, size_bytes, sort_order
          FROM task_media WHERE task_id = ? ORDER BY sort_order ASC`,
    args: [taskId],
  });

  let isSaved = false;
  if (viewerId) {
    const sRes = await db.execute({
      sql: `SELECT 1 FROM saved_tasks WHERE user_id = ? AND task_id = ? LIMIT 1`,
      args: [viewerId, taskId],
    });
    isSaved = sRes.rows.length > 0;
  }

  return {
    ...mapTaskRow(row as unknown as Record<string, unknown>),
    completionRequirements: String(row.completion_requirements ?? ''),
    deadlineAt: row.deadline_at ? String(row.deadline_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    creatorBio: String(row.creator_bio ?? ''),
    creatorCity: String(row.creator_city ?? ''),
    creatorReviewCount: Number(row.creator_review_count ?? 0),
    media: mediaRes.rows.map((m) => ({
      id: String(m.id),
      storageKey: String(m.storage_key),
      publicUrl: String(m.public_url),
      mimeType: String(m.mime_type),
      sizeBytes: Number(m.size_bytes),
      sortOrder: Number(m.sort_order),
    })),
    isSaved,
  };
}
