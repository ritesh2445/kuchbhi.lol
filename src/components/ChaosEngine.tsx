'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Sparkles, RotateCcw, AlertTriangle, X } from 'lucide-react';
import { useSound } from './SoundProvider';

const SNARKY_EYE_LINES = [
  'Stop poking my retina. Go post a ₹199 dare.',
  'You look bored. Press the red button. I dare you.',
  '47% of people here have zero impulse control.',
  'Blink twice if you need a weird side quest.',
  'Normal websites are for tax forms. Stay ajeeb.',
  'Your screen time is wild — at least make money off it.',
  'I saw you almost click the Boring button 👀',
];

const BREAKING_HEADLINES = [
  'BREAKING: LOCAL HUMAN CAUGHT SCROLLING FOR FREE INSTEAD OF CLAIMING A ₹500 ROAST BOUNTY',
  'ALERT: AJEEB.LOL SCIENTISTS CONFIRM 99.4% OF NORMAL WEBSITES ARE PUTTING PEOPLE TO SLEEP',
  'URGENT: TRAFFIC PIGEON ELECTED CEO OF CHAOS DEPARTMENT — ALL TASKS EXPIRE IN 7 DAYS',
  'FLASH: SOMEONE JUST PAID ₹199 FOR A DRAMATIC MOVIE-TRAILER ALARM TONE AND REGRETS NOTHING',
];

const RAIN_EMOJIS = ['🦑', '🥟', '🔥', '💸', '👀', '💣', '🪩', '🫖', '⚡', '👾', '🤡', '🌶️'];

interface RainDrop {
  id: number;
  emoji: string;
  left: number;
  duration: number;
  delay: number;
  size: number;
  rot: number;
}

export function GooglyEyes({
  compact = false,
}: {
  compact?: boolean;
}) {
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
    setTimeout(() => setQuote(null), 3800);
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
            className="absolute top-full mt-2 left-1/2 -translate-x-1/2 z-50 w-56 p-2.5 rounded-xl bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] shadow-sticker text-[11px] font-mono font-bold text-center leading-snug"
          >
            &ldquo;{quote}&rdquo;
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Global Chaos Engine:
 * - Floating "DO NOT PRESS" nuclear button (bottom-left on desktop, tucked cleanly above mobile nav)
 * - Triggers 6 genuinely absurd, hilarious surprises (Emoji Rain, Disco Rave, Earthquake, Upside-Down Flip, Breaking News Takeover, Mega Confetti)
 * - Always self-resets cleanly with zero stuck overlays or layout glitches!
 */
export function ChaosEngine() {
  const { play } = useSound();
  const [pressCount, setPressCount] = useState(0);
  const [rain, setRain] = useState<RainDrop[]>([]);
  const [breakingNews, setBreakingNews] = useState<string | null>(null);
  const [activeEffect, setActiveEffect] = useState<string | null>(null);
  const [chaosLevel, setChaosLevel] = useState<number>(0);

  // Apply/remove body-level chaos classes cleanly
  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('ajeeb-disco', activeEffect === 'disco');
    html.classList.toggle('ajeeb-upside-down', activeEffect === 'flip');
    html.classList.toggle('ajeeb-quake', activeEffect === 'quake');
    return () => {
      html.classList.remove('ajeeb-disco', 'ajeeb-upside-down', 'ajeeb-quake');
    };
  }, [activeEffect]);

  useEffect(() => {
    const html = document.documentElement;
    html.dataset.chaos = String(chaosLevel);
    return () => {
      delete html.dataset.chaos;
    };
  }, [chaosLevel]);

  // Listen for custom weirdness-dial events from homepage
  useEffect(() => {
    const onDial = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number') setChaosLevel(detail);
    };
    window.addEventListener('ajeeb:chaos-level', onDial);
    return () => window.removeEventListener('ajeeb:chaos-level', onDial);
  }, []);

  const spawnEmojiRain = useCallback((count = 26) => {
    const drops: RainDrop[] = Array.from({ length: count }).map((_, i) => ({
      id: Date.now() + i,
      emoji: RAIN_EMOJIS[Math.floor(Math.random() * RAIN_EMOJIS.length)]!,
      left: Math.random() * 94 + 2,
      duration: 2.2 + Math.random() * 1.8,
      delay: Math.random() * 0.5,
      size: 22 + Math.floor(Math.random() * 24),
      rot: (Math.random() - 0.5) * 360,
    }));
    setRain(drops);
    setTimeout(() => setRain([]), 4500);
  }, []);

  const triggerChaos = () => {
    const next = pressCount + 1;
    setPressCount(next);
    const pick = next % 5;

    if (pick === 1) {
      // 1. EARTHQUAKE + EMOJI STORM
      play('stamp');
      setActiveEffect('quake');
      spawnEmojiRain(30);
      setBreakingNews('⚠️ CHAOS QUAKE! YOU WERE LITERALLY TOLD NOT TO PRESS IT.');
      setTimeout(() => setActiveEffect(null), 900);
      setTimeout(() => setBreakingNews(null), 4500);
    } else if (pick === 2) {
      // 2. DISCO RAVE MODE (5s)
      play('reveal');
      setActiveEffect('disco');
      setBreakingNews('🪩 DISCO RAVE MODE ACTIVATED FOR 5 SECONDS! VIBRATE RESPONSIBLY.');
      setTimeout(() => setActiveEffect(null), 5000);
      setTimeout(() => setBreakingNews(null), 5000);
    } else if (pick === 3) {
      // 3. UPSIDE-DOWN DIMENSION (3.5s)
      play('whoosh');
      setActiveEffect('flip');
      setBreakingNews('🙃 AUSTRALIAN DIMENSION ACTIVATED — FLIPPING BACK IN 3... 2... 1...');
      setTimeout(() => setActiveEffect(null), 3500);
      setTimeout(() => setBreakingNews(null), 4000);
    } else if (pick === 4) {
      // 4. ABSURD BREAKING NEWS + COIN SHOWER
      play('coin');
      spawnEmojiRain(22);
      setBreakingNews(BREAKING_HEADLINES[Math.floor(Math.random() * BREAKING_HEADLINES.length)]!);
      setTimeout(() => setBreakingNews(null), 5500);
    } else {
      // 5. FULL OVERDRIVE COMBO
      play('reveal');
      setActiveEffect('disco');
      spawnEmojiRain(36);
      setBreakingNews('🔥 LEVEL 11 AJEEB OVERDRIVE! SCREEN-RECORD THIS FOR REELS.');
      setTimeout(() => setActiveEffect(null), 4200);
      setTimeout(() => setBreakingNews(null), 5000);
    }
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

      {/* Absurd Breaking News Banner */}
      <AnimatePresence>
        {breakingNews && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-1.5rem)] max-w-2xl bg-[#0f0f0f] text-acid border-[2.5px] border-acid rounded-2xl px-4 py-3 shadow-sticker-lg flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertTriangle className="w-5 h-5 text-coral shrink-0 animate-bounce" />
              <p className="font-mono font-black text-xs sm:text-sm leading-snug">{breakingNews}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setBreakingNews(null);
                setActiveEffect(null);
              }}
              aria-label="Close chaos alert"
              className="text-white/70 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating DO NOT PRESS Nuclear Button */}
      <div className="fixed bottom-20 md:bottom-6 left-3 sm:left-5 z-40 flex items-center gap-2">
        <motion.button
          type="button"
          whileHover={{ scale: 1.08, rotate: -4 }}
          whileTap={{ scale: 0.88, rotate: 4 }}
          onClick={triggerChaos}
          className="kb-btn bg-coral text-white border-[#0f0f0f] rounded-full px-3.5 py-2 text-xs shadow-sticker font-mono font-black tracking-wider"
        >
          <Flame className="w-4 h-4 animate-pulse" />
          <span className="hidden sm:inline">DO NOT PRESS</span>
          <span className="sm:hidden">WTF!</span>
          {pressCount > 0 && (
            <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#0f0f0f] text-acid text-[10px]">
              ×{pressCount}
            </span>
          )}
        </motion.button>

        {chaosLevel > 0 && (
          <button
            type="button"
            onClick={() => {
              setChaosLevel(0);
              window.dispatchEvent(new CustomEvent('ajeeb:chaos-level', { detail: 0 }));
              play('click');
            }}
            className="kb-btn bg-surface text-ink rounded-full p-2 text-xs"
            title="Reset Weirdness Dial to 0"
            aria-label="Reset Weirdness Dial"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </>
  );
}

/**
 * Interactive Weirdness Dial (0 → 11) for the Homepage.
 */
export function WeirdnessDial() {
  const { play } = useSound();
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const onExternal = (e: Event) => {
      const detail = (e as CustomEvent<number>).detail;
      if (typeof detail === 'number') setLevel(detail);
    };
    window.addEventListener('ajeeb:chaos-level', onExternal);
    return () => window.removeEventListener('ajeeb:chaos-level', onExternal);
  }, []);

  const update = (next: number) => {
    setLevel(next);
    play(next >= 9 ? 'reveal' : 'tick');
    window.dispatchEvent(new CustomEvent('ajeeb:chaos-level', { detail: next }));
  };

  const label =
    level === 0
      ? 'Suspiciously Normal'
      : level <= 4
      ? 'Mildly Unhinged'
      : level <= 8
      ? 'Certified Ajeeb'
      : 'MAXIMUM FEVER DREAM (11/10)';

  return (
    <div className="kb-card p-5 sm:p-6 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="kb-pill bg-berry text-white">
            <Sparkles className="w-3 h-3" /> Weirdness Dial
          </span>
          <span className="font-mono text-xs font-black text-coral">{label}</span>
        </div>
        <p className="text-xs sm:text-sm text-muted">
          Too polite for you? Crank this dial to mutate the entire site&apos;s physics, colors, and tilt in real time.
        </p>
      </div>

      <div className="flex items-center gap-3 shrink-0 sm:w-64">
        <input
          type="range"
          min={0}
          max={11}
          value={level}
          onChange={(e) => update(Number(e.target.value))}
          aria-label="Site weirdness level from 0 to 11"
          className="w-full accent-coral cursor-pointer h-2.5"
        />
        <span className="font-mono font-black text-lg w-10 text-center px-1.5 py-0.5 rounded-lg bg-[#0f0f0f] text-acid border-2 border-border">
          {level}
        </span>
      </div>
    </div>
  );
}
