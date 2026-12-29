'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Sparkles, RotateCcw, Zap, X } from 'lucide-react';
import { useSound } from './SoundProvider';
import {
  getChaosEffect,
  TOTAL_CHAOS_EFFECTS,
  type ChaosVisualMode,
} from '@/lib/chaos-effects';

export type AjeebMood = 'chill' | 'super-baddie' | 'super-ajeeb' | 'extra-ajeeb' | 'fever-dream';

const MOOD_LIST: Array<{
  id: AjeebMood;
  label: string;
  emoji: string;
  tagline: string;
  pillClass: string;
}> = [
  {
    id: 'chill',
    label: 'Chill Mode',
    emoji: '🫖',
    tagline: 'Clean zine energy',
    pillClass: 'bg-paper text-ink',
  },
  {
    id: 'super-baddie',
    label: 'Super Baddie',
    emoji: '💅',
    tagline: 'Hot-pink chrome glow',
    pillClass: 'bg-berry text-white',
  },
  {
    id: 'super-ajeeb',
    label: 'Super Ajeeb',
    emoji: '🦑',
    tagline: 'Acid neon shadows & comic pop',
    pillClass: 'bg-acid text-[#0f0f0f]',
  },
  {
    id: 'extra-ajeeb',
    label: 'Extra Ajeeb',
    emoji: '👾',
    tagline: 'Wobbling cards & loud contrasts',
    pillClass: 'bg-coral text-white',
  },
  {
    id: 'fever-dream',
    label: '2AM Fever Dream',
    emoji: '🪩',
    tagline: 'Dark neon rave palette',
    pillClass: 'bg-violet text-white',
  },
];

const SNARKY_EYE_LINES = [
  'Stop poking my retina. Go post a weird task.',
  'Try Super Baddie Mode. I dare you.',
  'Blink twice if you need a weird side quest.',
  'Normal websites are for tax forms. Stay ajeeb.',
  'Your screen time is wild — at least make money off it.',
];

interface RainDrop {
  id: number;
  emoji: string;
  left: number;
  duration: number;
  delay: number;
  size: number;
  rot: number;
}

export function GooglyEyes({ compact = false }: { compact?: boolean }) {
  const { play } = useSound();
  const [pupil, setPupil] = useState({ x: 0, y: 0 });
  const [dizzy, setDizzy] = useState(false);
  const [quote, setQuote] = useState<string | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      setPupil({ x: nx * 6, y: ny * 5 });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const poke = () => {
    play('pop');
    setDizzy(true);
    setQuote(SNARKY_EYE_LINES[Math.floor(Math.random() * SNARKY_EYE_LINES.length)]!);
    setTimeout(() => setDizzy(false), 900);
    setTimeout(() => setQuote(null), 3500);
  };

  return (
    <div className="relative inline-flex flex-col items-center">
      <button
        type="button"
        onClick={poke}
        aria-label="Poke the Ajeeb eyes"
        title="Click me!"
        className={`inline-flex items-center gap-1.5 rounded-full bg-[#0f0f0f] border-[2.5px] border-border shadow-sticker-sm cursor-pointer active:scale-90 transition-transform ${
          compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
        }`}
      >
        {[0, 1].map((i) => (
          <span
            key={i}
            className={`relative rounded-full bg-white border-2 border-[#0f0f0f] flex items-center justify-center overflow-hidden ${
              compact ? 'w-6 h-6' : 'w-8 h-8'
            }`}
          >
            <motion.span
              animate={
                dizzy
                  ? { x: [0, 5, -5, 4, 0], y: [0, -4, 4, -3, 0], scale: [1, 1.3, 0.8, 1] }
                  : { x: pupil.x, y: pupil.y }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 18 }}
              className={`rounded-full bg-[#0f0f0f] block ${compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'}`}
            >
              <span className="block w-1 h-1 rounded-full bg-acid ml-0.5 mt-0.5" />
            </motion.span>
          </span>
        ))}
      </button>

      <AnimatePresence>
        {quote && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.85 }}
            className="absolute top-full mt-2 left-0 sm:left-1/2 sm:-translate-x-1/2 z-50 w-52 p-2.5 rounded-xl bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] shadow-sticker text-[11px] font-mono font-bold text-center leading-snug"
          >
            &ldquo;{quote}&rdquo;
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Clean 4-effect Chaos Engine (Earthquake, Disco Rave, Gravity Flip, Emoji Storm).
 */
export function ChaosEngine() {
  const { play } = useSound();
  const [pressCount, setPressCount] = useState(0);
  const [rain, setRain] = useState<RainDrop[]>([]);
  const [banner, setBanner] = useState<{ index: number; title: string; headline: string } | null>(null);
  const [activeVisual, setActiveVisual] = useState<ChaosVisualMode | null>(null);
  const [mood, setMood] = useState<AjeebMood>('chill');

  useEffect(() => {
    const html = document.documentElement;
    if (activeVisual && activeVisual !== 'confetti') {
      html.dataset.fx = activeVisual;
    } else {
      delete html.dataset.fx;
    }
    return () => {
      delete html.dataset.fx;
    };
  }, [activeVisual]);

  useEffect(() => {
    const html = document.documentElement;
    if (mood && mood !== 'chill') {
      html.dataset.mood = mood;
    } else {
      delete html.dataset.mood;
    }
    return () => {
      delete html.dataset.mood;
    };
  }, [mood]);

  useEffect(() => {
    const onMood = (e: Event) => {
      const next = (e as CustomEvent<AjeebMood>).detail;
      if (next) setMood(next);
    };
    window.addEventListener('ajeeb:mood', onMood);
    return () => window.removeEventListener('ajeeb:mood', onMood);
  }, []);

  const spawnEmojiRain = useCallback((emojis: string[], count = 22) => {
    const drops: RainDrop[] = Array.from({ length: count }).map((_, i) => ({
      id: Date.now() + i,
      emoji: emojis[Math.floor(Math.random() * emojis.length)]!,
      left: Math.random() * 90 + 4,
      duration: 1.8 + Math.random() * 1.4,
      delay: Math.random() * 0.35,
      size: 22 + Math.floor(Math.random() * 20),
      rot: (Math.random() - 0.5) * 300,
    }));
    setRain(drops);
    setTimeout(() => setRain([]), 3600);
  }, []);

  const triggerChaos = () => {
    const next = pressCount + 1;
    setPressCount(next);

    const fx = getChaosEffect(next);
    play(fx.sfx);
    setActiveVisual(fx.visual);
    spawnEmojiRain(fx.emojis, fx.visual === 'confetti' ? 30 : 18);
    setBanner({ index: fx.index, title: fx.title, headline: fx.headline });

    window.setTimeout(() => {
      setActiveVisual((cur) => (cur === fx.visual ? null : cur));
    }, fx.durationMs);
    window.setTimeout(() => {
      setBanner((cur) => (cur && cur.index === fx.index ? null : cur));
    }, fx.durationMs + 1200);
  };

  return (
    <>
      {/* Emoji Rain Layer */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
        <AnimatePresence>
          {rain.map((d) => (
            <motion.span
              key={d.id}
              initial={{ y: -60, opacity: 1, rotate: 0 }}
              animate={{ y: '110vh', opacity: [1, 1, 0], rotate: d.rot }}
              exit={{ opacity: 0 }}
              transition={{ duration: d.duration, delay: d.delay, ease: 'easeIn' }}
              style={{ left: `${d.left}%`, fontSize: `${d.size}px` }}
              className="absolute top-0 select-none"
            >
              {d.emoji}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      {/* Responsive Bottom Chaos Banner — inset-x-3 keeps it strictly inside mobile screens */}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.index + '-' + pressCount}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            className="fixed bottom-20 md:bottom-5 inset-x-3 mx-auto z-50 max-w-xl bg-[#0f0f0f] text-acid border-[2.5px] border-acid rounded-2xl px-4 py-3 shadow-sticker-lg flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <Zap className="w-5 h-5 text-coral shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-widest text-white/80">
                  FX {banner.index}/{TOTAL_CHAOS_EFFECTS} · {banner.title}
                </p>
                <p className="font-mono font-black text-xs sm:text-sm leading-snug text-acid break-words">
                  {banner.headline}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setBanner(null);
                setActiveVisual(null);
              }}
              aria-label="Close chaos alert"
              className="text-white/80 hover:text-white shrink-0 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Compact Chaos Button (4 curated effects) */}
      <div className="fixed bottom-20 md:bottom-6 left-3 sm:left-5 z-40 flex items-center gap-2">
        <motion.button
          type="button"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.9 }}
          onClick={triggerChaos}
          className="kb-btn bg-coral text-white border-[#0f0f0f] rounded-full px-3.5 py-2 text-xs shadow-sticker font-mono font-black tracking-wider"
        >
          <Flame className="w-3.5 h-3.5" />
          <span>CHAOS</span>
        </motion.button>

        {mood !== 'chill' && (
          <button
            type="button"
            onClick={() => {
              setMood('chill');
              window.dispatchEvent(new CustomEvent('ajeeb:mood', { detail: 'chill' }));
              play('click');
            }}
            className="kb-btn bg-surface text-ink rounded-full p-2 text-xs"
            title="Reset to Chill Mode"
            aria-label="Reset Mood to Chill"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </>
  );
}

/**
 * Named Mood Switcher: Chill, Super Baddie, Super Ajeeb, Extra Ajeeb, 2AM Fever Dream.
 */
export function WeirdnessDial() {
  const { play } = useSound();
  const [mood, setMood] = useState<AjeebMood>('chill');

  useEffect(() => {
    const onExternal = (e: Event) => {
      const next = (e as CustomEvent<AjeebMood>).detail;
      if (next) setMood(next);
    };
    window.addEventListener('ajeeb:mood', onExternal);
    return () => window.removeEventListener('ajeeb:mood', onExternal);
  }, []);

  const pickMood = (next: AjeebMood) => {
    setMood(next);
    play(next === 'chill' ? 'click' : next === 'extra-ajeeb' || next === 'fever-dream' ? 'reveal' : 'pop');
    window.dispatchEvent(new CustomEvent('ajeeb:mood', { detail: next }));
  };

  const activeInfo = MOOD_LIST.find((m) => m.id === mood) || MOOD_LIST[0]!;

  return (
    <div className="kb-card p-5 sm:p-6 bg-surface space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="kb-pill bg-berry text-white">
            <Sparkles className="w-3 h-3" /> Pick Your Mood
          </span>
          <span className="font-mono text-xs font-black text-coral">
            {activeInfo.emoji} {activeInfo.tagline}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {MOOD_LIST.map((m) => {
          const active = mood === m.id;
          return (
            <motion.button
              key={m.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => pickMood(m.id)}
              className={`kb-btn text-xs sm:text-sm py-2 px-3.5 ${
                active
                  ? `${m.pillClass} ring-2 ring-offset-2 ring-acid`
                  : 'bg-paper text-ink hover:bg-surface-2'
              }`}
            >
              <span>{m.emoji}</span>
              <span>{m.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
