'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, SlidersHorizontal, Sparkles, Compass, Plus } from 'lucide-react';
import type { TaskCardItem } from '@/lib/tasks';
import { TaskCard } from './TaskCard';
import { EmptyState, SkeletonCard } from './ui/Primitives';
import { useAuth } from './AuthProvider';
import { getContrastTextColor } from '@/lib/format';

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  color: string;
  isSensitiveOptIn: boolean;
}

export function ExploreClient({
  initialTasks,
  initialTotal,
  categories,
}: {
  initialTasks: TaskCardItem[];
  initialTotal: number;
  categories: CategoryItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [tasks, setTasks] = useState<TaskCardItem[]>(initialTasks);
  const [total, setTotal] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [locationMode, setLocationMode] = useState(searchParams.get('locationMode') || 'all');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'trending');
  const [minReward, setMinReward] = useState(searchParams.get('minReward') || '');
  const [includeDating, setIncludeDating] = useState(false);

  useEffect(() => {
    try {
      const prev = JSON.parse(localStorage.getItem('kb_quest_stamps') || '{}');
      localStorage.setItem('kb_quest_stamps', JSON.stringify({ ...prev, explore: true }));
      window.dispatchEvent(new Event('kb:stamp'));
    } catch {
      // ignore
    }
  }, []);

  const fetchTasks = useCallback(
    async (offset = 0, append = false) => {
      setLoading(true);
      const qs = new URLSearchParams();
      if (q.trim()) qs.set('q', q.trim());
      if (category !== 'all') qs.set('category', category);
      if (type !== 'all') qs.set('type', type);
      if (locationMode !== 'all') qs.set('locationMode', locationMode);
      if (city.trim()) qs.set('city', city.trim());
      if (sort) qs.set('sort', sort);
      if (minReward) qs.set('minReward', minReward);
      if (includeDating) qs.set('includeDating', 'true');
      qs.set('offset', String(offset));
      qs.set('limit', '12');

      try {
        const res = await fetch(`/api/tasks?${qs.toString()}`, { cache: 'no-store' });
        const json = await res.json();
        if (json.ok) {
          setTasks((prev) => (append ? [...prev, ...json.data.tasks] : json.data.tasks));
          setTotal(json.data.total);
        }
      } finally {
        setLoading(false);
      }
    },
    [q, category, type, locationMode, city, sort, minReward, includeDating]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      fetchTasks(0, false);
    }, 220);
    return () => clearTimeout(t);
  }, [fetchTasks]);

  const applyFilter = (nextCat: string) => {
    setCategory(nextCat);
    const params = new URLSearchParams(searchParams.toString());
    if (nextCat === 'all') params.delete('category');
    else params.set('category', nextCat);
    router.replace(`/explore?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span className="kb-pill bg-acid text-[#0f0f0f] mb-2 -rotate-1">
            <Compass className="w-3.5 h-3.5" /> Live 7-Day Feed
          </span>
          <h1 className="font-display font-black text-4xl md:text-5xl tracking-tight">
            Explore KuchBhi Drops
          </h1>
          <p className="text-sm text-muted mt-1 font-mono">
            {total} active {total === 1 ? 'task' : 'tasks'} · Expired drops auto-vanish
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/surprise" className="kb-btn bg-acid text-[#0f0f0f] text-sm">
            <Sparkles className="w-4 h-4" /> Surprise Me
          </Link>
          <Link href="/tasks/new" className="kb-btn bg-coral text-white text-sm">
            <Plus className="w-4 h-4" /> Post Task
          </Link>
        </div>
      </div>

      {/* Filter console */}
      <div className="kb-card p-4 md:p-5 bg-surface mb-7 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search weird quests, roasts, cafés, cities..."
              className="kb-input pl-10"
            />
          </div>
          <div className="md:col-span-2">
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City (e.g. Mumbai)"
              className="kb-input"
            />
          </div>
          <div className="md:col-span-2">
            <select value={locationMode} onChange={(e) => setLocationMode(e.target.value)} className="kb-input" aria-label="Location mode">
              <option value="all">Anywhere</option>
              <option value="remote">Remote Only</option>
              <option value="in_person">In-Person</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="kb-input" aria-label="Sort tasks">
              <option value="trending">Trending</option>
              <option value="newest">Newest Drops</option>
              <option value="recommended">Recommended</option>
              <option value="reward_high">Highest Reward</option>
              <option value="expiring_soon">Expiring Soonest</option>
            </select>
          </div>
        </div>

        {/* Paid/Free + Min reward + Opt-in */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-dashed border-border/25">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-muted mr-1" />
            {[
              { id: 'all', label: 'All Drops' },
              { id: 'paid', label: 'Paid Only' },
              { id: 'free', label: 'Free Challenges' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setType(item.id)}
                className={`kb-pill cursor-pointer transition-colors ${
                  type === item.id ? 'bg-[#0f0f0f] text-acid' : 'bg-paper hover:bg-surface-2'
                }`}
              >
                {item.label}
              </button>
            ))}

            {type === 'paid' && (
              <input
                type="number"
                min={0}
                value={minReward}
                onChange={(e) => setMinReward(e.target.value)}
                placeholder="Min ₹"
                className="w-24 px-2.5 py-1 text-xs font-mono rounded-full border-2 border-border bg-paper"
              />
            )}
          </div>

          {user?.datingOptIn && (
            <label className="inline-flex items-center gap-2 text-xs font-mono font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={includeDating}
                onChange={(e) => setIncludeDating(e.target.checked)}
                className="w-4 h-4 accent-berry"
              />
              Show opt-in Dating & Meetups
            </label>
          )}
        </div>

        {/* Category sticker pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => applyFilter('all')}
            className={`kb-pill shrink-0 cursor-pointer ${
              category === 'all' ? 'bg-acid text-[#0f0f0f]' : 'bg-paper hover:bg-surface-2'
            }`}
          >
            All Categories
          </button>
          {categories
            .filter((c) => !c.isSensitiveOptIn || user?.datingOptIn)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => applyFilter(c.slug)}
                style={
                  category === c.slug
                    ? { backgroundColor: c.color, color: getContrastTextColor(c.color) }
                    : undefined
                }
                className={`kb-pill shrink-0 cursor-pointer ${
                  category === c.slug ? 'shadow-sticker-sm' : 'bg-paper hover:bg-surface-2'
                }`}
              >
                {c.name}
              </button>
            ))}
        </div>
      </div>

      {/* Results grid */}
      {loading && tasks.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-7 h-7" />}
          title="Zero drops matched that combo"
          description="Try widening your filters, or post this exact weird idea yourself and watch people jump in."
          action={
            <Link href="/tasks/new" className="kb-btn bg-coral text-white text-sm">
              Post a Task →
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tasks.map((task, idx) => (
              <TaskCard key={task.id} task={task} index={idx} />
            ))}
          </div>

          {tasks.length < total && (
            <div className="text-center mt-10">
              <button
                type="button"
                disabled={loading}
                onClick={() => fetchTasks(tasks.length, true)}
                className="kb-btn bg-surface text-sm px-6 py-3"
              >
                {loading ? 'Loading more drops...' : `Load More (${total - tasks.length} left)`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
