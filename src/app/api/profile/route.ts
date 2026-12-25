import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth';
import { getDb } from '@/db/client';
import { profileUpdateSchema } from '@/lib/validation';
import { assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { parseJsonArray, parseJsonObject } from '@/lib/format';

export async function GET() {
  try {
    const user = await requireUser();
    const db = getDb();
    const res = await db.execute({
      sql: `SELECT * FROM user_profiles WHERE user_id = ? LIMIT 1`,
      args: [user.id],
    });
    const r = res.rows[0];
    if (!r) return jsonOk(null);
    return jsonOk({
      userId: user.id,
      username: String(r.username),
      displayName: String(r.display_name),
      bio: String(r.bio ?? ''),
      avatarUrl: r.avatar_url ? String(r.avatar_url) : null,
      locationCity: String(r.location_city ?? ''),
      locationRegion: String(r.location_region ?? ''),
      locationCountry: String(r.location_country ?? 'IN'),
      interests: parseJsonArray<string>(String(r.interests_json ?? '[]')),
      skills: parseJsonArray<string>(String(r.skills_json ?? '[]')),
      profileVisibility: String(r.profile_visibility),
      showLocation: Number(r.show_location) === 1,
      allowMessagesFrom: String(r.allow_messages_from),
      datingOptIn: Number(r.dating_opt_in) === 1,
      notificationPrefs: parseJsonObject(String(r.notification_prefs_json ?? '{}'), {
        email_applications: true,
        email_messages: true,
        email_payments: true,
        email_connections: true,
        email_security: true,
      }),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    const data = profileUpdateSchema.parse(await req.json());
    const db = getDb();

    const sets: string[] = [];
    const args: Array<string | number | null> = [];
    if (data.displayName !== undefined) {
      sets.push('display_name = ?');
      args.push(data.displayName);
    }
    if (data.bio !== undefined) {
      sets.push('bio = ?');
      args.push(data.bio);
    }
    if (data.avatarUrl !== undefined) {
      sets.push('avatar_url = ?');
      args.push(data.avatarUrl);
    }
    if (data.locationCity !== undefined) {
      sets.push('location_city = ?');
      args.push(data.locationCity);
    }
    if (data.locationRegion !== undefined) {
      sets.push('location_region = ?');
      args.push(data.locationRegion);
    }
    if (data.locationCountry !== undefined) {
      sets.push('location_country = ?');
      args.push(data.locationCountry.toUpperCase());
    }
    if (data.interests !== undefined) {
      sets.push('interests_json = ?');
      args.push(JSON.stringify(data.interests));
    }
    if (data.skills !== undefined) {
      sets.push('skills_json = ?');
      args.push(JSON.stringify(data.skills));
    }
    if (data.profileVisibility !== undefined) {
      sets.push('profile_visibility = ?');
      args.push(data.profileVisibility);
    }
    if (data.showLocation !== undefined) {
      sets.push('show_location = ?');
      args.push(data.showLocation ? 1 : 0);
    }
    if (data.allowMessagesFrom !== undefined) {
      sets.push('allow_messages_from = ?');
      args.push(data.allowMessagesFrom);
    }
    if (data.datingOptIn !== undefined) {
      sets.push('dating_opt_in = ?');
      args.push(data.datingOptIn ? 1 : 0);
    }
    if (data.notificationPrefs !== undefined) {
      sets.push('notification_prefs_json = ?');
      args.push(JSON.stringify(data.notificationPrefs));
    }

    if (sets.length > 0) {
      sets.push('updated_at = ?');
      args.push(new Date().toISOString(), user.id);
      await db.execute({
        sql: `UPDATE user_profiles SET ${sets.join(', ')} WHERE user_id = ?`,
        args,
      });
    }

    return jsonOk({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
