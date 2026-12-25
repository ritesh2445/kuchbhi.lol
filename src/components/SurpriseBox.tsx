'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dices,
  Sparkles,
  Bookmark,
  ArrowRight,
  RefreshCw,
  Clock,
  MapPin,
  Globe,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { formatMoney, formatTimeLeft, getContrastTextColor } from '@/lib/format';
import { useAuth } from './AuthProvider';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { playSound } from '@/lib/sound';
import { StarburstSeal } from './Scribbles';

interface SurpriseResult {
  kind: 'task' | 'prompt';
  item: {
    id?: string;
    key?: string;
    title: string;
    description: string;
    categoryName?: string;
    categorySlug?: string;
    categoryColor?: string;
    taskType: 'paid' | 'free';
    rewardAmountMinor?: number;
    currency?: string;
    locationMode: string;
    city?: string;
    expiresAt?: string | null;
    estimatedTime?: string;
    vibe?: string;
    consentRequired?: boolean;
  };
}

const SPIN_FLASHES = [
  'RAIDING THE CHAOS VAULT...',
  'SHUFFLING SIDE QUESTS...',
  'IGNORING BORING PLANS...',
  'ROLLING THE 7-DAY DICE...',
  'FINDING SOMETHING UNHINGED...',
];

const CONFETTI_DOTS = [
  { x: -120, y: -70, color: '#C8FF00', rot: 25 },
  { x: -85, y: -115, color: '#FF4D1F', rot: -35 },
  { x: 0, y: -130, color: '#00D4FF', rot: 55 },
  { x: 88, y: -110, color: '#FF2E93', rot: -20 },
  { x: 130, y: -60, color: '#FFB800', rot: 40 },
  { x: -135, y: 20, color: '#8B5CF6', rot: -45 },
  { x: 138, y: 15, color: '#C8FF00', rot: 30 },
  { x: -60, y: -85, color: '#FF2E93', rot: 15 },
  { x: 65, y: -80, color: '#00D4FF', rot: -60 },
];

export function SurpriseBox({
  compact = false,
  categories = [],
}: {
  compact?: boolean;
  categories?: Array<{ slug: string; name: string }>;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { play } = useSound();
  const [spinning, setSpinning] = useState(false);
  const [flashIdx, setFlashIdx] = useState(0);
  const [result, setResult] = useState<SurpriseResult | null>(null);
  const [burstKey, setBurstKey] = useState(0);
  const [spinsCount, setSpinsCount] = useState(0);
  const [typeFilter, setTypeFilter] = useState<'all' | 'paid' | 'free'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [saved, setSaved] = useState(false);

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    setSaved(false);

    const ticker = setInterval(() => {
      setFlashIdx((i) => (i + 1) % SPIN_FLASHES.length);
      playSound('tick');
    }, 115);

    try {
      const qs = new URLSearchParams();
      if (typeFilter !== 'all') qs.set('type', typeFilter);
      if (catFilter !== 'all') qs.set('category', catFilter);

      const [res] = await Promise.all([
        fetch(`/api/surprise?${qs.toString()}`, { method: 'POST' }),
        // Intentional anticipation delay so the variable-reward reveal hits harder
        new Promise((resolve) => setTimeout(resolve, 680)),
      ]);
      const json = await res.json();
      if (json.ok && json.data) {
        const surpriseData = json.data as SurpriseResult;
        setResult(surpriseData);
        setBurstKey((k) => k + 1);
        setSpinsCount((c) => c + 1);
        play('reveal');
        if (surpriseData.kind === 'task' && surpriseData.item.taskType === 'paid') {
          setTimeout(() => play('coin'), 180);
        }
        try {
          const prev = JSON.parse(localStorage.getItem('kb_quest_stamps') || '{}');
          localStorage.setItem('kb_quest_stamps', JSON.stringify({ ...prev, surprise: true }));
          window.dispatchEvent(new Event('kb:stamp'));
        } catch {
          // ignore
        }
      } else {
        toast(json.error?.message || 'Surprise box jammed! Try again.', 'error');
      }
    } catch {
      toast('Could not spin right now. Try again!', 'error');
    } finally {
      clearInterval(ticker);
      setSpinning(false);
    }
  };

  const handleSave = async () => {
    if (!result || result.kind !== 'task' || !result.item.id) {
      toast('Turn this prompt into a live task to save it!', 'info');
      return;
    }
    if (!user) {
      toast('Sign in to stash this surprise for later!', 'info');
      return;
    }
    const res = await fetch(`/api/tasks/${result.item.id}/save`, { method: 'POST' });
    const json = await res.json();
    if (json.ok) {
      setSaved(Boolean(json.data.saved));
      toast(json.data.saved ? 'Saved to your locker!' : 'Unsaved.', 'success');
    }
  };

  return (
    <div className="relative">
      {/* Main crate */}
      <div className="kb-card bg-surface overflow-hidden relative">
        {/* Hazard top strip */}
        <div className="h-3.5 w-full kb-hazard-stripe border-b-[2.5px] border-border" />

        <div className={compact ? 'p-4 sm:p-6 md:p-8' : 'p-4 sm:p-7 md:p-10'}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <span className="kb-pill bg-[#0f0f0f] text-acid border-border -rotate-2">
                <Dices className="w-3.5 h-3.5" /> Mystery Crate
              </span>
              {spinsCount > 0 && (
                <span className="kb-pill bg-mango text-[#0f0f0f] rotate-1">
                  {spinsCount} {spinsCount === 1 ? 'spin' : 'spins'} today
                </span>
              )}
            </div>

            {!compact && (
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'paid', 'free'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeFilter(t)}
                    className={`kb-pill cursor-pointer transition-colors ${
                      typeFilter === t ? 'bg-acid text-[#0f0f0f]' : 'bg-surface-2 hover:bg-surface'
                    }`}
                  >
                    {t === 'all' ? 'Anything' : t === 'paid' ? 'Paid Only' : 'Free Chaos'}
                  </button>
                ))}
                {categories.length > 0 && (
                  <select
                    value={catFilter}
                    onChange={(e) => setCatFilter(e.target.value)}
                    aria-label="Filter surprise category"
                    className="kb-pill bg-surface-2 cursor-pointer pr-6"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          {/* Interactive stage */}
          <div className="relative min-h-[210px] rounded-xl border-[2.5px] border-dashed border-border bg-paper p-5 md:p-7 flex items-center justify-center overflow-hidden">
            {/* Confetti burst */}
            <AnimatePresence>
              {burstKey > 0 && !spinning && (
                <div key={burstKey} className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  {CONFETTI_DOTS.map((dot, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                      animate={{ x: dot.x, y: dot.y, scale: 1.1, opacity: 0, rotate: dot.rot * 3 }}
                      transition={{ duration: 0.75, ease: 'easeOut' }}
                      className="absolute w-3.5 h-3.5 rounded-sm border-2 border-[#0f0f0f]"
                      style={{ backgroundColor: dot.color }}
                    />
                  ))}
                </div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {spinning ? (
                <motion.div
                  key="spinning"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1, rotate: [-2, 2, -2, 2, 0] }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ rotate: { repeat: Infinity, duration: 0.25 } }}
                  className="text-center py-6"
                >
                  <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-acid border-[2.5px] border-border shadow-sticker flex items-center justify-center text-[#0f0f0f]">
                    <Dices className="w-10 h-10 animate-spin" />
                  </div>
                  <p className="font-mono font-extrabold text-sm tracking-widest text-coral">
                    {SPIN_FLASHES[flashIdx]}
                  </p>
                </motion.div>
              ) : result ? (
                <motion.div
                  key={`${result.kind}-${result.item.id || result.item.key}-${burstKey}`}
                  initial={{ scale: 0.8, y: 18, opacity: 0, rotate: -3 }}
                  animate={{ scale: 1, y: 0, opacity: 1, rotate: 0 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                  className="w-full"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span
                      className="kb-pill"
                      style={{
                        backgroundColor: result.item.categoryColor || '#C8FF00',
                        color: getContrastTextColor(result.item.categoryColor || '#C8FF00'),
                      }}
                    >
                      {result.item.categoryName || result.item.vibe || 'Random Drop'}
                    </span>
                    {result.kind === 'task' && result.item.taskType === 'paid' && result.item.rewardAmountMinor ? (
                      <span className="kb-pill bg-acid text-[#0f0f0f]">
                        {formatMoney(result.item.rewardAmountMinor, result.item.currency)}
                      </span>
                    ) : (
                      <span className="kb-pill bg-sky text-[#0f0f0f]">
                        {result.kind === 'prompt' ? 'Mini Challenge' : 'Free Quest'}
                      </span>
                    )}
                    {result.item.consentRequired && (
                      <span className="kb-pill bg-berry text-white">
                        <ShieldCheck className="w-3 h-3" /> Mutual Consent 18+
                      </span>
                    )}
                  </div>

                  <h3 className="font-display font-black text-xl sm:text-2xl md:text-3xl leading-tight tracking-tight mb-2">
                    {result.item.title}
                  </h3>
                  <p className="text-sm md:text-base text-muted mb-5 max-w-2xl">
                    {result.item.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-muted mb-5">
                    <span className="inline-flex items-center gap-1">
                      {result.item.locationMode === 'remote' ? (
                        <Globe className="w-3.5 h-3.5" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5" />
                      )}
                      {result.item.city || result.item.locationMode}
                    </span>
                    {result.kind === 'task' && result.item.expiresAt && (
                      <span className="inline-flex items-center gap-1 text-coral font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        {formatTimeLeft(result.item.expiresAt).label}
                      </span>
                    )}
                    {result.item.estimatedTime && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />~{result.item.estimatedTime}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {result.kind === 'task' && result.item.id ? (
                      <>
                        <Link
                          href={`/tasks/${result.item.id}`}
                          className="kb-btn bg-coral text-white text-sm"
                        >
                          Open This Quest <ArrowRight className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={handleSave}
                          className={`kb-btn text-sm ${saved ? 'bg-berry text-white' : 'bg-surface'}`}
                        >
                          <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
                          {saved ? 'Saved!' : 'Save for Later'}
                        </button>
                      </>
                    ) : (
                      <Link
                        href={`/tasks/new?title=${encodeURIComponent(result.item.title)}&description=${encodeURIComponent(result.item.description)}`}
                        className="kb-btn bg-coral text-white text-sm"
                      >
                        <Plus className="w-4 h-4" /> Post This as a Real Task
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={spin}
                      className="kb-btn bg-acid text-[#0f0f0f] text-sm"
                    >
                      <RefreshCw className="w-4 h-4" /> Spin Again
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-4 relative"
                >
                  <StarburstSeal className="w-20 h-20 bg-acid text-[#0f0f0f] mx-auto mb-4 text-xs -rotate-12 animate-float">
                    TAP<br />TO<br />CHAOS
                  </StarburstSeal>
                  <h3 className="font-display font-black text-2xl md:text-3xl tracking-tight mb-2">
                    No idea what to do tonight?
                  </h3>
                  <p className="text-sm text-muted max-w-md mx-auto mb-5">
                    Crack open the crate. You&apos;ll pull a live paid gig, a weird free dare, or a spontaneous human mission. No romantic auto-matching — consent always comes first.
                  </p>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.04, rotate: -1.5 }}
                    whileTap={{ scale: 0.94, rotate: 2 }}
                    onClick={spin}
                    data-sfx="whoosh"
                    className="kb-btn kb-btn-shine bg-coral text-white text-lg px-7 py-3.5 shadow-sticker"
                  >
                    <Sparkles className="w-5 h-5" /> SURPRISE ME
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
