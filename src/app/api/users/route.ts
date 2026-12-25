import { NextRequest } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { parseJsonArray } from '@/lib/format';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET(req: NextRequest) {
  try {
    const viewer = await getCurrentUser();
    await ensureMigrated();
    const db = getDb();

    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') || '').trim().toLowerCase();
    const city = (sp.get('city') || '').trim().toLowerCase();
    const interest = (sp.get('interest') || '').trim().toLowerCase();
    const datingOnly = sp.get('datingOnly') === 'true';

    const conditions = [`u.status = 'active'`, `p.profile_visibility = 'public'`];
    const args: Array<string | number> = [];

    if (viewer) {
      conditions.push(`u.id <> ?`);
      args.push(viewer.id);
      conditions.push(
        `NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = ? AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = ?))`
      );
      args.push(viewer.id, viewer.id);
    }

    if (q) {
      conditions.push(`(LOWER(p.display_name) LIKE ? OR LOWER(p.username) LIKE ? OR LOWER(p.bio) LIKE ?)`);
      args.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (city) {
      conditions.push(`LOWER(p.location_city) LIKE ?`);
      args.push(`%${city}%`);
    }
    if (interest) {
      conditions.push(`LOWER(p.interests_json) LIKE ?`);
      args.push(`%${interest}%`);
    }
    if (datingOnly) {
      // Strictly opt-in only!
      conditions.push(`p.dating_opt_in = 1`);
    }

    let viewerInterests: string[] = [];
    if (viewer) {
      const vp = await db.execute({
        sql: `SELECT interests_json FROM user_profiles WHERE user_id = ? LIMIT 1`,
        args: [viewer.id],
      });
      viewerInterests = parseJsonArray<string>(vp.rows[0]?.interests_json ? String(vp.rows[0].interests_json) : null).map((s) =>
        s.toLowerCase()
      );
    }

    const res = await db.execute({
      sql: `SELECT u.id, p.username, p.display_name, p.bio, p.avatar_url,
                   p.location_city, p.location_country, p.show_location,
                   p.interests_json, p.skills_json, p.dating_opt_in,
                   p.avg_rating, p.review_count, p.completed_tasks_count, p.reputation_score
            FROM users u
            JOIN user_profiles p ON p.user_id = u.id
            WHERE ${conditions.join(' AND ')}
            ORDER BY p.reputation_score DESC, p.completed_tasks_count DESC
            LIMIT 48`,
      args,
    });

    const connMap = new Map<string, string>();
    if (viewer) {
      const cRes = await db.execute({
        sql: `SELECT requester_id, addressee_id, status FROM connections WHERE requester_id = ? OR addressee_id = ?`,
        args: [viewer.id, viewer.id],
      });
      for (const c of cRes.rows) {
        const reqId = String(c.requester_id);
        const addId = String(c.addressee_id);
        const status = String(c.status);
        if (reqId === viewer.id) {
          connMap.set(addId, status === 'pending' ? 'pending_sent' : status);
        } else {
          connMap.set(reqId, status === 'pending' ? 'pending_received' : status);
        }
      }
    }

    const users = res.rows.map((r) => {
      const id = String(r.id);
      const interests = parseJsonArray<string>(String(r.interests_json ?? '[]'));
      const mutualInterests = viewerInterests.length
        ? interests.filter((i) => viewerInterests.includes(i.toLowerCase()))
        : [];
      return {
        id,
        username: String(r.username),
        displayName: String(r.display_name),
        bio: String(r.bio ?? ''),
        avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
        locationCity: Number(r.show_location) === 1 ? String(r.location_city ?? '') : '',
        locationCountry: Number(r.show_location) === 1 ? String(r.location_country ?? 'IN') : '',
        interests,
        skills: parseJsonArray<string>(String(r.skills_json ?? '[]')),
        mutualInterests,
        datingOptIn: Number(r.dating_opt_in) === 1,
        avgRating: Number(r.avg_rating ?? 0),
        reviewCount: Number(r.review_count ?? 0),
        completedTasksCount: Number(r.completed_tasks_count ?? 0),
        reputationScore: Number(r.reputation_score ?? 100),
        connectionStatus: connMap.get(id) || 'none',
      };
    });

    return jsonOk({ users });
  } catch (err) {
    return jsonError(err);
  }
}
