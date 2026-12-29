import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { parseJsonArray } from './format';

export interface SocialPostItem {
  id: string;
  authorUserId: string | null;
  authorHandle: string;
  isAnonymous: boolean;
  postType: string;
  body: string;
  pollOptions: Array<{ label: string; votes: number }>;
  myPollVote: number | null;
  moodTag: string;
  isGoldenVip: boolean;
  likesCount: number;
  repliesCount: number;
  repostsCount: number;
  expiresAt: string | null;
  createdAt: string;
  isFollowingAuthor: boolean;
}

const DEMO_PREVIEW_POSTS = [
  {
    id: 'pst_demo_1',
    authorHandle: '@midnight_chaotic',
    isAnonymous: 0,
    anonAlias: null,
    postType: 'poll',
    body: 'Be brutally honest: what actually ruins your sleep schedule every single night? 👀',
    pollOptions: [
      '3AM overthinking + Spotify',
      'Scrolling reels with 4% battery',
      'Texting someone I should block',
      'Randomly reorganizing my entire life',
    ],
    moodTag: 'Live Poll',
    isGoldenVip: 1,
    likes: 42,
    replies: 2,
    reposts: 9,
  },
  {
    id: 'pst_demo_2',
    authorHandle: 'Masked Squid #404',
    isAnonymous: 1,
    anonAlias: 'Masked Squid #404',
    postType: 'confession',
    body: "Confession: I turned off read receipts in 2023 and I still read everyone's message from the notification bar in 0.4 seconds.",
    pollOptions: null,
    moodTag: '2AM Confession',
    isGoldenVip: 0,
    likes: 87,
    replies: 1,
    reposts: 24,
  },
  {
    id: 'pst_demo_3',
    authorHandle: '@zoya_unfiltered',
    isAnonymous: 0,
    anonAlias: null,
    postType: 'ask_answer',
    body: '🎭 Q: "What\'s your most controversial green flag in a person?"\n\n💬 A: When they send chaotic 4-minute voice notes instead of dry "ok cool" texts.',
    pollOptions: null,
    moodTag: 'Anon Ask',
    isGoldenVip: 0,
    likes: 63,
    replies: 0,
    reposts: 15,
  },
  {
    id: 'pst_demo_4',
    authorHandle: 'Neon Ghost #812',
    isAnonymous: 1,
    anonAlias: 'Neon Ghost #812',
    postType: 'confession',
    body: 'Unpopular opinion: LinkedIn is just Instagram for people pretending they love waking up at 5 AM to optimize B2B synergy 💀',
    pollOptions: null,
    moodTag: 'Hot Take',
    isGoldenVip: 0,
    likes: 119,
    replies: 1,
    reposts: 38,
  },
  {
    id: 'pst_demo_5',
    authorHandle: '@kai_delulu',
    isAnonymous: 0,
    anonAlias: null,
    postType: 'poll',
    body: 'If you had to delete ONE app from your phone forever, which one goes first?',
    pollOptions: ['Instagram', 'X / Twitter', 'Snapchat', 'LinkedIn (easy)'],
    moodTag: 'Debate',
    isGoldenVip: 0,
    likes: 54,
    replies: 0,
    reposts: 11,
  },
];

export async function ensureDemoPreviewFeed(): Promise<void> {
  await ensureMigrated();
  const db = getDb();
  const cnt = await db.execute({ sql: `SELECT COUNT(*) AS c FROM social_posts`, args: [] });
  if (Number(cnt.rows[0]?.c ?? 0) > 0) return;

  const now = Date.now();
  for (let i = 0; i < DEMO_PREVIEW_POSTS.length; i++) {
    const p = DEMO_PREVIEW_POSTS[i]!;
    await db.execute({
      sql: `INSERT OR IGNORE INTO social_posts
            (id, user_id, author_handle, is_anonymous, anon_alias, post_type, body, poll_options_json,
             mood_tag, is_golden_vip, likes_count, replies_count, reposts_count, created_at)
            VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        p.id,
        p.authorHandle,
        p.isAnonymous,
        p.anonAlias,
        p.postType,
        p.body,
        p.pollOptions ? JSON.stringify(p.pollOptions) : null,
        p.moodTag,
        p.isGoldenVip,
        p.likes,
        p.replies,
        p.reposts,
        new Date(now - i * 1800_000).toISOString(),
      ],
    });
  }

  await db.execute({
    sql: `INSERT OR IGNORE INTO social_replies (id, post_id, user_id, author_handle, is_anonymous, anon_alias, body, created_at)
          VALUES
            ('rep_demo_1', 'pst_demo_1', NULL, 'Anon #219', 1, 'Anon #219', 'Scrolling reels at 4% battery while holding the charger next to me 😭', ?),
            ('rep_demo_2', 'pst_demo_1', NULL, '@dev_chaotic', 0, NULL, 'Randomly deciding at 2:40 AM to build a startup is missing from the poll', ?),
            ('rep_demo_3', 'pst_demo_2', NULL, 'Anon #777', 1, 'Anon #777', 'Airplane mode peek method still undefeated', ?),
            ('rep_demo_4', 'pst_demo_4', NULL, 'Anon #305', 1, 'Anon #305', '"Here is what getting ghosted taught me about B2B SaaS" 💀', ?)`,
    args: [
      new Date(now - 900_000).toISOString(),
      new Date(now - 600_000).toISOString(),
      new Date(now - 450_000).toISOString(),
      new Date(now - 300_000).toISOString(),
    ],
  });
}

export async function queryFeedPosts(opts: {
  tab?: string;
  limit?: number;
  offset?: number;
  viewerId?: string | null;
  voterKey?: string | null;
} = {}): Promise<{ posts: SocialPostItem[]; total: number; hasMore: boolean }> {
  await ensureDemoPreviewFeed();
  const db = getDb();
  const tab = (opts.tab || 'for_you').toLowerCase();
  const limit = Math.min(Math.max(opts.limit ?? 18, 1), 40);
  const offset = Math.max(opts.offset ?? 0, 0);
  const nowIso = new Date().toISOString();

  const conditions = [`(p.expires_at IS NULL OR p.expires_at > ?)`];
  const args: Array<string | number> = [nowIso];

  if (tab === 'confessions') {
    conditions.push(`(p.post_type = 'confession' OR p.is_anonymous = 1)`);
  } else if (tab === 'polls') {
    conditions.push(`p.post_type = 'poll'`);
  } else if (tab === 'following') {
    if (!opts.viewerId) return { posts: [], total: 0, hasMore: false };
    conditions.push(
      `p.is_anonymous = 0 AND p.user_id IN (SELECT following_id FROM user_follows WHERE follower_id = ?)`
    );
    args.push(opts.viewerId);
  }

  const where = conditions.join(' AND ');
  const [rowsRes, countRes] = await Promise.all([
    db.execute({
      sql: `SELECT p.* FROM social_posts p
            WHERE ${where}
            ORDER BY p.is_golden_vip DESC, p.created_at DESC
            LIMIT ? OFFSET ?`,
      args: [...args, limit, offset],
    }),
    db.execute({ sql: `SELECT COUNT(*) AS cnt FROM social_posts p WHERE ${where}`, args }),
  ]);

  const pollCountsByPost: Record<string, number[]> = {};
  const myVoteByPost: Record<string, number> = {};
  const followingSet = new Set<string>();

  const pollPostIds = rowsRes.rows
    .filter((r) => String(r.post_type) === 'poll')
    .map((r) => String(r.id));

  if (pollPostIds.length > 0) {
    const placeholders = pollPostIds.map(() => '?').join(',');
    const votesRes = await db.execute({
      sql: `SELECT post_id, option_index, COUNT(*) AS cnt
            FROM social_poll_votes
            WHERE post_id IN (${placeholders})
            GROUP BY post_id, option_index`,
      args: pollPostIds,
    });
    for (const v of votesRes.rows) {
      const pid = String(v.post_id);
      const idx = Number(v.option_index);
      if (!pollCountsByPost[pid]) pollCountsByPost[pid] = [0, 0, 0, 0];
      pollCountsByPost[pid]![idx] = Number(v.cnt ?? 0);
    }

    if (opts.voterKey) {
      const myVotesRes = await db.execute({
        sql: `SELECT post_id, option_index FROM social_poll_votes WHERE voter_key = ? AND post_id IN (${placeholders})`,
        args: [opts.voterKey, ...pollPostIds],
      });
      for (const mv of myVotesRes.rows) {
        myVoteByPost[String(mv.post_id)] = Number(mv.option_index);
      }
    }
  }

  if (opts.viewerId) {
    const fRes = await db.execute({
      sql: `SELECT following_id FROM user_follows WHERE follower_id = ?`,
      args: [opts.viewerId],
    });
    for (const fr of fRes.rows) followingSet.add(String(fr.following_id));
  }

  const posts: SocialPostItem[] = rowsRes.rows.map((r) => {
    const id = String(r.id);
    const isAnonymous = Number(r.is_anonymous ?? 0) === 1;
    const authorUserId = !isAnonymous && r.user_id ? String(r.user_id) : null;
    const pollOptions = r.poll_options_json ? parseJsonArray<string>(String(r.poll_options_json)) : [];
    const rawCounts = pollCountsByPost[id] || [];
    return {
      id,
      authorUserId,
      authorHandle: isAnonymous ? String(r.anon_alias || 'Anonymous Ghost') : String(r.author_handle),
      isAnonymous,
      postType: String(r.post_type),
      body: String(r.body),
      pollOptions: pollOptions.map((label, idx) => ({ label, votes: rawCounts[idx] ?? 0 })),
      myPollVote: myVoteByPost[id] ?? null,
      moodTag: String(r.mood_tag || 'Unfiltered'),
      isGoldenVip: Number(r.is_golden_vip ?? 0) === 1,
      likesCount: Number(r.likes_count ?? 0),
      repliesCount: Number(r.replies_count ?? 0),
      repostsCount: Number(r.reposts_count ?? 0),
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      createdAt: String(r.created_at),
      isFollowingAuthor: authorUserId ? followingSet.has(authorUserId) : false,
    };
  });

  const total = Number(countRes.rows[0]?.cnt ?? 0);
  return { posts, total, hasMore: offset + posts.length < total };
}
