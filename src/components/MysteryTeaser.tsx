'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { LockOpen, Eye, ArrowRight, Sparkles } from 'lucide-react';
import type { TaskCardItem } from '@/lib/tasks';
import { formatMoney, formatTimeLeft } from '@/lib/format';
import { useSound } from './SoundProvider';

export function MysteryTeaser({ task }: { task: TaskCardItem | null }) {
  const [revealed, setRevealed] = useState(false);
  const { play } = useSound();

  if (!task) return null;

  const crack = () => {
    setRevealed(true);
    play('reveal');
    try {
      const prev = JSON.parse(localStorage.getItem('kb_quest_stamps') || '{}');
      localStorage.setItem('kb_quest_stamps', JSON.stringify({ ...prev, mystery: true }));
      window.dispatchEvent(new Event('kb:stamp'));
    } catch {
      // ignore
    }
  };

  return (
    <div id="mystery" className="relative">
      <div className="kb-card bg-[#111114] text-[#faf6eb] border-border p-6 md:p-8 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-acid/20 blur-2xl pointer-events-none" />
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <span className="kb-pill bg-acid text-[#0f0f0f] border-[#0f0f0f] -rotate-1">
            <Sparkles className="w-3 h-3" /> Mystery Side Quest
          </span>
          <span className="font-mono text-xs text-acid font-bold">
            {formatTimeLeft(task.expiresAt).label.toUpperCase()}
          </span>
        </div>

        {!revealed ? (
          <div className="py-2">
            <p className="font-display font-black text-2xl md:text-3xl tracking-tight mb-2">
              Someone in <span className="text-acid">{task.city || 'India'}</span> just posted a{' '}
              <span className="underline decoration-coral decoration-4">
                {task.taskType === 'paid'
                  ? formatMoney(task.rewardAmountMinor, task.currency)
                  : 'free chaotic'}
              </span>{' '}
              {task.category.name.toLowerCase()} quest.
            </p>
            <div className="relative rounded-xl border-2 border-dashed border-[#faf6eb]/40 p-4 my-4 bg-white/5 overflow-hidden min-h-[92px] flex items-center justify-center">
              <p className="font-display font-bold text-base sm:text-lg blur-md select-none opacity-60 text-center">
                {task.title} — {task.description.slice(0, 90)}
              </p>
              <motion.button
                type="button"
                whileHover={{ scale: 1.04, rotate: -1 }}
                whileTap={{ scale: 0.95 }}
                onClick={crack}
                data-sfx="stamp"
                className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] absolute inset-0 m-auto w-fit h-fit px-4 sm:px-5 py-2.5 text-xs sm:text-sm whitespace-nowrap shadow-sticker-coral"
              >
                <LockOpen className="w-4 h-4" /> RIP TAPE TO REVEAL
              </motion.button>
            </div>
            <p className="text-xs font-mono text-[#faf6eb]/70">
              Zero clickbait — this is a real live task waiting for an applicant.
            </p>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, rotate: -1 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20 }}
          >
            <p className="text-xs font-mono text-acid mb-1 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> UNSEALED!
            </p>
            <h3 className="font-display font-black text-2xl md:text-3xl tracking-tight mb-2">
              {task.title}
            </h3>
            <p className="text-sm text-[#faf6eb]/85 mb-5 max-w-2xl line-clamp-3">
              {task.description}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/tasks/${task.id}`}
                className="kb-btn bg-coral text-white border-[#0f0f0f] text-sm"
              >
                Accept / View Task <ArrowRight className="w-4 h-4" />
              </Link>
              <span className="font-mono text-xs text-[#faf6eb]/75">
                {task.applicationsCount} already jumped in
              </span>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
