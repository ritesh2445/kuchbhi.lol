'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Flame, Sparkles, ArrowRight } from 'lucide-react';

interface Stamps {
  explore?: boolean;
  surprise?: boolean;
  mystery?: boolean;
  create?: boolean;
  people?: boolean;
}

const STAMP_STEPS: Array<{ key: keyof Stamps; label: string; href: string }> = [
  { key: 'surprise', label: 'Spin Surprise Me', href: '/surprise' },
  { key: 'explore', label: 'Browse live drops', href: '/explore' },
  { key: 'mystery', label: 'Crack Mystery Card', href: '/#mystery' },
  { key: 'people', label: 'Scout cool humans', href: '/people' },
  { key: 'create', label: 'Post or join 1 task', href: '/tasks/new' },
];

export function QuestStampCard() {
  const [stamps, setStamps] = useState<Stamps>({});

  useEffect(() => {
    const sync = () => {
      try {
        const raw = localStorage.getItem('kb_quest_stamps');
        setStamps(raw ? (JSON.parse(raw) as Stamps) : {});
      } catch {
        setStamps({});
      }
    };
    sync();
    window.addEventListener('kb:stamp', sync);
    return () => window.removeEventListener('kb:stamp', sync);
  }, []);

  const doneCount = STAMP_STEPS.filter((s) => stamps[s.key]).length;
  const pct = Math.round((doneCount / STAMP_STEPS.length) * 100);

  return (
    <div className="kb-card p-5 md:p-6 bg-surface relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-acid text-[#0f0f0f] border-2 border-border flex items-center justify-center shadow-sticker-sm -rotate-3">
            {doneCount === 5 ? <Sparkles className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
          </span>
          <div>
            <p className="font-display font-black text-base leading-none">
              {doneCount === 5 ? 'Certified Chaos Agent!' : 'Your First-Hour Stamp Card'}
            </p>
            <p className="text-xs font-mono text-muted mt-1">
              {doneCount}/5 stamps punched · Finish the loop while drops are live
            </p>
          </div>
        </div>
        <span className="font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-[#0f0f0f] text-acid border border-border">
          {pct}%
        </span>
      </div>

      <div className="h-3 w-full rounded-full bg-surface-2 border-2 border-border overflow-hidden mb-4">
        <div
          className="h-full bg-coral transition-all duration-500"
          style={{ width: `${Math.max(pct, 4)}%` }}
        />
      </div>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-5 gap-2">
        {STAMP_STEPS.map((step) => {
          const checked = Boolean(stamps[step.key]);
          return (
            <Link
              key={step.key}
              href={step.href}
              className={`group flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border-2 border-border text-xs font-display font-bold transition-all ${
                checked
                  ? 'bg-acid text-[#0f0f0f]'
                  : 'bg-paper hover:bg-surface-2'
              }`}
            >
              <span className="truncate">{step.label}</span>
              <span
                className={`w-5 h-5 rounded-full border-2 border-border flex items-center justify-center shrink-0 ${
                  checked ? 'bg-[#0f0f0f] text-acid' : 'bg-surface'
                }`}
              >
                {checked ? <Check className="w-3 h-3 stroke-[3]" /> : <ArrowRight className="w-3 h-3 opacity-60 group-hover:translate-x-0.5 transition-transform" />}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
