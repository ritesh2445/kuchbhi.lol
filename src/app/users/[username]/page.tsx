import React from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Star, CheckCircle2 } from 'lucide-react';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { parseJsonArray } from '@/lib/format';
import { Avatar } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  await ensureMigrated();
  const db = getDb();

  const res = await db.execute({
    sql: `SELECT u.id, u.status, p.*
          FROM user_profiles p JOIN users u ON u.id = p.user_id
          WHERE LOWER(p.username) = LOWER(?) AND u.status = 'active' LIMIT 1`,
    args: [username],
  });
  const row = res.rows[0];
  if (!row) notFound();

  const userId = String(row.id);
  const interests = parseJsonArray<string>(String(row.interests_json ?? '[]'));
  const skills = parseJsonArray<string>(String(row.skills_json ?? '[]'));

  const [reviewsRes, tasksRes] = await Promise.all([
    db.execute({
      sql: `SELECT r.*, p.username AS reviewer_username, p.display_name AS reviewer_name
            FROM reviews r JOIN user_profiles p ON p.user_id = r.reviewer_id
            WHERE r.reviewee_id = ? ORDER BY r.created_at DESC LIMIT 20`,
      args: [userId],
    }),
    db.execute({
      sql: `SELECT id, title, task_type, status, reward_amount_minor, currency
            FROM tasks WHERE creator_id = ? AND status = 'active' AND visibility = 'public'
            ORDER BY published_at DESC LIMIT 12`,
      args: [userId],
    }),
  ]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="kb-card p-7 md:p-9 bg-surface mb-6">
        <div className="flex flex-col sm:flex-row items-start gap-5">
          <Avatar src={row.avatar_url ? String(row.avatar_url) : null} name={String(row.display_name)} size="xl" />
          <div className="flex-1">
            <h1 className="font-display font-black text-3xl md:text-4xl">{String(row.display_name)}</h1>
            <p className="font-mono text-sm text-muted">@{String(row.username)}</p>
            {Number(row.show_location) === 1 && row.location_city && (
              <p className="text-xs font-mono text-muted inline-flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5" /> {String(row.location_city)}, {String(row.location_country)}
              </p>
            )}
            <p className="mt-3 text-base">{String(row.bio || 'Just here for unpredictable side quests.')}</p>
            <div className="flex flex-wrap gap-3 mt-4 text-xs font-mono font-bold">
              <span className="kb-pill bg-acid text-[#0f0f0f]">
                <Star className="w-3.5 h-3.5" /> {Number(row.avg_rating || 0)} ({Number(row.review_count || 0)} reviews)
              </span>
              <span className="kb-pill bg-sky text-[#0f0f0f]">
                <CheckCircle2 className="w-3.5 h-3.5" /> {Number(row.completed_tasks_count || 0)} completed
              </span>
              <span className="kb-pill bg-paper">Rep: {Number(row.reputation_score || 100)}</span>
            </div>
          </div>
        </div>

        {(interests.length > 0 || skills.length > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-6 border-t-2 border-dashed border-border/30">
            <div>
              <p className="font-mono text-xs font-bold uppercase text-muted mb-2">Interests</p>
              <div className="flex flex-wrap gap-1.5">
                {interests.map((i) => <span key={i} className="kb-pill bg-paper">{i}</span>)}
              </div>
            </div>
            <div>
              <p className="font-mono text-xs font-bold uppercase text-muted mb-2">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {skills.map((s) => <span key={s} className="kb-pill bg-mango text-[#0f0f0f]">{s}</span>)}
              </div>
            </div>
          </div>
        )}
      </div>

      {tasksRes.rows.length > 0 && (
        <div className="kb-card p-6 bg-surface mb-6">
          <h2 className="font-display font-black text-xl mb-4">Active Drops</h2>
          <div className="space-y-2.5">
            {tasksRes.rows.map((t) => (
              <Link key={String(t.id)} href={`/tasks/${String(t.id)}`} className="block p-3.5 rounded-xl bg-paper border-2 border-border hover:bg-acid hover:text-[#0f0f0f] transition-colors font-display font-bold">
                {String(t.title)}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="kb-card p-6 bg-surface">
        <h2 className="font-display font-black text-xl mb-4">Reviews ({reviewsRes.rows.length})</h2>
        {reviewsRes.rows.length === 0 ? (
          <p className="text-sm text-muted">No reviews yet.</p>
        ) : (
          <div className="space-y-3">
            {reviewsRes.rows.map((r) => (
              <div key={String(r.id)} className="p-4 rounded-xl bg-paper border-2 border-border">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-display font-bold">{String(r.reviewer_name)} (@{String(r.reviewer_username)})</span>
                  <span className="font-mono text-mango">{'★'.repeat(Number(r.rating))}</span>
                </div>
                <p className="text-sm">{String(r.comment)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
