import React from 'react';
import Link from 'next/link';
import { getHomepageAnnouncement } from '@/lib/settings';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { queryFeedPosts } from '@/lib/feed';
import { LiveBillboard } from '@/components/LiveBillboard';
import { SocialFeedClient } from '@/components/SocialFeedClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await ensureMigrated();
  const db = getDb();

  const [announcement, statsRes, initialFeed] = await Promise.all([
    getHomepageAnnouncement(),
    Promise.all([
      db.execute({
        sql: `SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'active' AND visibility = 'public' AND (expires_at IS NULL OR expires_at > ?)`,
        args: [new Date().toISOString()],
      }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM users WHERE status = 'active'`, args: [] }),
    ]),
    queryFeedPosts({ tab: 'for_you', limit: 18, offset: 0 }),
  ]);

  const liveDropsCount = Number(statsRes[0].rows[0]?.cnt ?? 0);
  const liveUsersCount = Number(statsRes[1].rows[0]?.cnt ?? 0);

  return (
    <div className="w-full overflow-x-clip">
      {announcement.enabled && (
        <div className="bg-[#0f0f0f] text-acid border-b-[2.5px] border-border px-3 sm:px-4 py-2 text-center">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-mono font-bold tracking-wide sm:tracking-wider">
            <span>⚡ {announcement.text}</span>
            <Link
              href="/ask"
              className="underline decoration-2 underline-offset-2 text-white hover:text-acid whitespace-nowrap"
            >
              Get Your Anon Ask Link →
            </Link>
          </div>
        </div>
      )}

      {/* Live 24h Neon LED Jumbotron Billboard */}
      <div className="max-w-7xl mx-auto px-4 pt-5">
        <LiveBillboard />
      </div>

      {/* Social-First Unfiltered Gen-Z Feed (SSR pre-populated — zero blank skeleton boxes!) */}
      <SocialFeedClient
        liveUsersCount={liveUsersCount}
        liveDropsCount={liveDropsCount}
        initialPosts={initialFeed.posts}
        initialHasMore={initialFeed.hasMore}
      />
    </div>
  );
}
