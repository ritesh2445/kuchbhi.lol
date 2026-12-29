'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Heart, MapPin, Globe, Clock, Flame, Users, ShieldCheck } from 'lucide-react';
import type { TaskCardItem } from '@/lib/tasks';
import { formatMoney, formatTimeLeft, getContrastTextColor } from '@/lib/format';
import { Avatar } from './ui/Primitives';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { cn } from '@/lib/ids';

const TILT_CLASSES = [
  'sm:-rotate-[0.8deg]',
  'sm:rotate-[0.7deg]',
  'sm:-rotate-[0.4deg]',
  'sm:rotate-[0.9deg]',
  'sm:-rotate-[0.9deg]',
  'sm:rotate-[0.5deg]',
];

export function TaskCard({
  task,
  index = 0,
  tilted = true,
  onSavedChange,
}: {
  task: TaskCardItem;
  index?: number;
  tilted?: boolean;
  onSavedChange?: (taskId: string, saved: boolean) => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { play } = useSound();
  const [saved, setSaved] = useState(Boolean(task.isSaved));
  const [saving, setSaving] = useState(false);
  const [timeInfo, setTimeInfo] = useState(() => formatTimeLeft(task.expiresAt));

  useEffect(() => {
    setSaved(Boolean(task.isSaved));
  }, [task.isSaved]);

  // Live countdown ticker creates authentic 7-day scarcity urgency
  useEffect(() => {
    const id = setInterval(() => {
      setTimeInfo(formatTimeLeft(task.expiresAt));
    }, 30_000);
    return () => clearInterval(id);
  }, [task.expiresAt]);

  const progressPct = (() => {
    if (!task.publishedAt || !task.expiresAt) return 50;
    const start = new Date(task.publishedAt).getTime();
    const end = new Date(task.expiresAt).getTime();
    const now = Date.now();
    if (end <= start) return 0;
    return Math.max(4, Math.min(100, Math.round(((end - now) / (end - start)) * 100)));
  })();

  const handleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast('Sign in first to stash quests for later!', 'info');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/tasks/${task.id}/save`, { method: 'POST' });
      const json = await res.json();
      if (json.ok) {
        const nextSaved = Boolean(json.data.saved);
        setSaved(nextSaved);
        onSavedChange?.(task.id, nextSaved);
        play(nextSaved ? 'pop' : 'click');
        toast(nextSaved ? 'Stashed in your chaos locker!' : 'Removed from saved.', 'success');
      } else {
        toast(json.error?.message || 'Could not update save state.', 'error');
      }
    } catch {
      toast('Network hiccup — try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const tilt = tilted ? TILT_CLASSES[index % TILT_CLASSES.length] : '';
  const tapeAngle = index % 2 === 0 ? '-rotate-3 left-6' : 'rotate-2 right-7';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.25) }}
      className={cn('relative pt-2', tilt, 'hover:rotate-0 transition-transform duration-150')}
    >
      {/* Masking tape strip */}
      <span className={cn('kb-tape -top-1 z-10', tapeAngle)} aria-hidden="true" />

      <Link
        href={`/tasks/${task.id}`}
        className="kb-card kb-card-hover flex flex-col h-full overflow-hidden group relative"
      >
        {task.coverImageUrl && (
          <div className="h-40 w-full overflow-hidden border-b-[2.5px] border-border bg-surface-2 relative">
            <img
              src={task.coverImageUrl}
              alt={task.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {task.isFeatured && (
              <span className="absolute top-2.5 left-2.5 kb-pill bg-coral text-white rotate-[-2deg]">
                <Flame className="w-3 h-3" /> Hot Drop
              </span>
            )}
          </div>
        )}

        <div className="p-5 flex-1 flex flex-col">
          {/* Top badges */}
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="kb-pill"
                style={{
                  backgroundColor: task.category.color || '#C8FF00',
                  color: getContrastTextColor(task.category.color || '#C8FF00'),
                }}
              >
                {task.category.name}
              </span>
              {(task.isFeatured || task.priorityTier > 0) && !task.coverImageUrl && (
                <span className="kb-pill bg-coral text-white">
                  <Flame className="w-3 h-3" /> {task.priorityTier >= 2 ? 'Super Priority' : 'Priority'}
                </span>
              )}
              {task.giftTitle && (
                <span className="kb-pill bg-mango text-[#0f0f0f]">
                  🎁 Gift Giveaway
                </span>
              )}
              <span className="kb-pill bg-acid text-[#0f0f0f]">
                ⭐ +{task.starsReward || 25}
              </span>
              {task.consentRequired && (
                <span className="kb-pill bg-berry text-white">
                  <ShieldCheck className="w-3 h-3" /> Opt-In
                </span>
              )}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.72, rotate: -14 }}
              onClick={handleSave}
              disabled={saving}
              aria-label={saved ? 'Remove from saved' : 'Save task'}
              className={cn(
                'w-8 h-8 rounded-lg border-2 border-border flex items-center justify-center shrink-0 transition-colors',
                saved ? 'bg-berry text-white' : 'bg-surface hover:bg-surface-2'
              )}
            >
              <Heart className={cn('w-4 h-4', saved && 'fill-current')} />
            </motion.button>
          </div>

          {/* Title & pitch */}
          <h3 className="font-display font-black text-lg leading-snug tracking-tight mb-2 group-hover:underline decoration-[3px] decoration-coral underline-offset-2 line-clamp-2">
            {task.title}
          </h3>
          <p className="text-sm text-muted line-clamp-2 mb-4 flex-1">{task.description}</p>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-muted mb-3">
            <span className="inline-flex items-center gap-1">
              {task.locationMode === 'remote' ? (
                <Globe className="w-3.5 h-3.5" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              {task.locationMode === 'remote'
                ? 'Remote'
                : task.city || task.locationMode}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              {task.applicationsCount} in
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 font-bold',
                timeInfo.urgent ? 'text-coral' : 'text-ink'
              )}
            >
              <Clock className="w-3.5 h-3.5" />
              {timeInfo.label}
            </span>
          </div>

          {/* 7-day burn-down bar */}
          <div className="h-2 w-full rounded-full bg-surface-2 border border-border overflow-hidden mb-4">
            <div
              className={cn(
                'h-full transition-all duration-500',
                timeInfo.urgent ? 'bg-coral' : 'bg-acid'
              )}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Footer: creator + reward stamp */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-border/30">
            <div className="flex items-center gap-2 min-w-0">
              <Avatar src={task.creator.avatarUrl} name={task.creator.displayName} size="sm" />
              <div className="min-w-0">
                <p className="font-display font-bold text-xs truncate">{task.creator.displayName}</p>
                <p className="font-mono text-[10px] text-muted truncate">@{task.creator.username}</p>
              </div>
            </div>

            {task.taskType === 'paid' ? (
              <span className="shrink-0 font-mono font-extrabold text-sm px-2.5 py-1 rounded-lg bg-acid text-[#0f0f0f] border-2 border-border shadow-sticker-sm -rotate-2">
                {formatMoney(task.rewardAmountMinor, task.currency)}
              </span>
            ) : (
              <span className="shrink-0 font-mono font-extrabold text-xs px-2.5 py-1 rounded-lg bg-sky text-[#0f0f0f] border-2 border-border shadow-sticker-sm rotate-1">
                FREE QUEST
              </span>
            )}
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
