import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { queryActiveTasks, listCategories } from '@/lib/tasks';
import { ExploreClient } from '@/components/ExploreClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Explore Live 7-Day Tasks',
  description: 'Browse trending paid gigs, weird random dares, free community challenges, and local experiences on KuchBhi.',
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
