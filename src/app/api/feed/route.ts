import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';
import { GOLDEN_PIN_PRICES } from '@/lib/store';
import { sha256Hex } from '@/lib/crypto';
import { parseJsonArray } from '@/lib/format';

const ANON_ALIASES = [
  'Masked Squid',
  'Neon Ghost',
  'Midnight Pigeon',
  'Chaotic Gremlin',
  '2AM Philosopher',
  'Velvet Phantom',
  'Rogue Comet',
  'Shadow Chai',
];

function randomAnonAlias(): string {
  const name = ANON_ALIASES[Math.floor(Math.random() * ANON_ALIASES.length)]!;
  const num = Math.floor(100 + Math.random() * 899);
  return `${name} #${num}`;
}

const createPostSchema = z.object({
  body: z.string().trim().min(2, 'Say something real (2+ chars).').max(500),
  postType: z.enum(['thought', 'confession', 'poll']).optional().default('thought'),
  isAnonymous: z.boolean().optional().default(false),
  authorHandle: z.string().trim().min(2).max(28).optional(),
  moodTag: z.string().trim().max(28).optional().default('Unfiltered'),
  pollOptions: z.array(z.string().trim().min(1).max(60)).min(2).max(4).optional(),
  vanishIn7Days: z.boolean().optional().default(false),
  goldenVip: z.boolean().optional().default(false),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('USD'),
});

const patchFeedSchema = z.object({
  postId: z.string().min(1),
  action: z.enum(['like', 'repost', 'vote_poll']),
  optionIndex: z.number().int().min(0).max(3).optional(),
});

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    const db = getDb();
    const viewer = await getCurrentUser();
    const sp = req.nextUrl.searchParams;
    const tab = (sp.get('tab') || 'for_you').toLowerCase();
    const limit = Math.min(Math.max(Number(sp.get('limit') || 20), 1), 40);
    const offset = Math.max(Number(sp.get('offset') || 0), 0);
    const nowIso = new Date().toISOString();

    const conditions = [`(p.expires_at IS NULL OR p.expires_at > ?)`];
    const args: Array<string | number> = [nowIso];

    if (tab === 'confessions') {
      conditions.push(`(p.post_type = 'confession' OR p.is_anonymous = 1)`);
    } else if (tab === 'polls') {
      conditions.push(`p.post_type = 'poll'`);
    } else if (tab === 'following') {
      if (!viewer) {
        return jsonOk({ posts: [], total: 0, hasMore: false });
      }
      conditions.push(`p.is_anonymous = 0 AND p.user_id IN (SELECT following_id FROM user_follows WHERE follower_id = ?)`);
      args.push(viewer.id);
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
      db.execute({
        sql: `SELECT COUNT(*) AS cnt FROM social_posts p WHERE ${where}`,
        args,
      }),
    ]);

    const postIds = rowsRes.rows.map((r) => String(r.id));
    const pollCountsByPost: Record<string, number[]> = {};
    const myVoteByPost: Record<string, number> = {};
    const followingSet = new Set<string>();

    if (postIds.length > 0) {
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

        const voterKey = viewer ? `u:${viewer.id}` : `ip:${sha256Hex(getClientIp(req)).slice(0, 24)}`;
        const myVotesRes = await db.execute({
          sql: `SELECT post_id, option_index FROM social_poll_votes WHERE voter_key = ? AND post_id IN (${placeholders})`,
          args: [voterKey, ...pollPostIds],
        });
        for (const mv of myVotesRes.rows) {
          myVoteByPost[String(mv.post_id)] = Number(mv.option_index);
        }
      }

      if (viewer) {
        const fRes = await db.execute({
          sql: `SELECT following_id FROM user_follows WHERE follower_id = ?`,
          args: [viewer.id],
        });
        for (const fr of fRes.rows) {
          followingSet.add(String(fr.following_id));
        }
      }
    }

    const posts = rowsRes.rows.map((r) => {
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
        pollOptions: pollOptions.map((label, idx) => ({
          label,
          votes: rawCounts[idx] ?? 0,
        })),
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
    const payload = { posts, total, hasMore: offset + posts.length < total };
    return viewer ? jsonOk(payload) : jsonOkCached(payload, 10, 45);
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`feed-post:${ip}`, RATE_LIMITS.message);

    const data = createPostSchema.parse(await req.json());
    const pollText = data.pollOptions ? data.pollOptions.join(' ') : '';
    const safety = screenContentForSafety(`${data.body} ${pollText}`);
    if (!safety.allowed) {
      throw new ApiError(
        400,
        'POLICY_VIOLATION',
        'Slang is welcome, but harassment, doxxing, violence, and illegal content are strictly banned.'
      );
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const now = new Date();
    const nowIso = now.toISOString();
    const id = newId('pst');

    const isAnonymous = data.isAnonymous || data.postType === 'confession' || !user;
    const anonAlias = isAnonymous ? randomAnonAlias() : null;
    const authorHandle = user
      ? `@${user.username}`
      : data.authorHandle
      ? data.authorHandle.startsWith('@')
        ? data.authorHandle
        : `@${data.authorHandle}`
      : anonAlias!;

    const postType = data.pollOptions && data.pollOptions.length >= 2 ? 'poll' : data.postType;
    const expiresAt = data.vanishIn7Days
      ? new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
      : null;
    const isGoldenVip = data.goldenVip ? 1 : 0;

    await db.execute({
      sql: `INSERT INTO social_posts
            (id, user_id, author_handle, is_anonymous, anon_alias, post_type, body, poll_options_json,
             mood_tag, is_golden_vip, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        id,
        user?.id ?? null,
        authorHandle,
        isAnonymous ? 1 : 0,
        anonAlias,
        postType,
        data.body,
        data.pollOptions ? JSON.stringify(data.pollOptions) : null,
        data.moodTag,
        isGoldenVip,
        expiresAt,
        nowIso,
      ],
    });

    if (isGoldenVip === 1) {
      const amountMinor = GOLDEN_PIN_PRICES[data.currency] ?? GOLDEN_PIN_PRICES.USD;
      await db.execute({
        sql: `INSERT INTO store_purchases (id, user_id, sku, amount_minor, currency, provider, status, metadata_json, created_at)
              VALUES (?, ?, 'golden_wall_pin', ?, ?, 'mock', 'paid', ?, ?)`,
        args: [newId('pur'), user?.id ?? null, amountMinor, data.currency, JSON.stringify({ postId: id }), nowIso],
      });
    }

    return jsonOk(
      {
        id,
        authorUserId: !isAnonymous && user ? user.id : null,
        authorHandle: isAnonymous ? anonAlias! : authorHandle,
        isAnonymous,
        postType,
        body: data.body,
        pollOptions: (data.pollOptions || []).map((label) => ({ label, votes: 0 })),
        myPollVote: null,
        moodTag: data.moodTag,
        isGoldenVip: isGoldenVip === 1,
        likesCount: 0,
        repliesCount: 0,
        repostsCount: 0,
        expiresAt,
        createdAt: nowIso,
        isFollowingAuthor: false,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const ip = getClientIp(req);
    enforceRateLimit(`feed-react:${ip}`, RATE_LIMITS.general);
    const data = patchFeedSchema.parse(await req.json());

    await ensureMigrated();
    const db = getDb();

    if (data.action === 'like') {
      await db.execute({
        sql: `UPDATE social_posts SET likes_count = likes_count + 1 WHERE id = ?`,
        args: [data.postId],
      });
      return jsonOk({ ok: true });
    }

    if (data.action === 'repost') {
      await db.execute({
        sql: `UPDATE social_posts SET reposts_count = reposts_count + 1 WHERE id = ?`,
        args: [data.postId],
      });
      return jsonOk({ ok: true });
    }

    if (data.action === 'vote_poll') {
      if (data.optionIndex === undefined) {
        throw new ApiError(400, 'INVALID_VOTE', 'Select a poll option.');
      }
      const user = await getCurrentUser();
      const voterKey = user ? `u:${user.id}` : `ip:${sha256Hex(ip).slice(0, 24)}`;
      await db.execute({
        sql: `INSERT INTO social_poll_votes (id, post_id, voter_key, option_index, created_at)
              VALUES (?, ?, ?, ?, ?)
              ON CONFLICT(post_id, voter_key) DO UPDATE SET option_index = excluded.option_index`,
        args: [newId('plv'), data.postId, voterKey, data.optionIndex, new Date().toISOString()],
      });
      return jsonOk({ ok: true, optionIndex: data.optionIndex });
    }

    return jsonOk({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
