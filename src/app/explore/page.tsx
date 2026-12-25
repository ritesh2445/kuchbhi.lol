import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { queryActiveTasks, listCategories } from '@/lib/tasks';
import { ExploreClient } from '@/components/ExploreClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Explore Live 7-Day Bounties & Gigs',
  description:
    'Browse trending paid bounties (₹199+), weird dares, creative roasts, and free challenges disappearing in 7 days on KuchBhi.lol.',
  alternates: { canonical: '/explore' },
  openGraph: {
    title: 'Explore Live 7-Day Bounties & Gigs | KuchBhi.lol',
    description:
      'Live cash bounties from ₹199 and weird free challenges across India. Every drop expires in 7 days.',
    url: '/explore',
  },
};

export default async function ExplorePage() {
  const [{ tasks, total }, categories] = await Promise.all([
    queryActiveTasks({ sort: 'trending', limit: 12 }),
    listCategories(false),
  ]);

  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-12 font-mono text-sm">Loading feed...</div>}>
      <ExploreClient initialTasks={tasks} initialTotal={total} categories={categories} />
    </Suspense>
  );
}
