'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame,
  Send,
  Share2,
  Bomb,
  Lock,
  Sparkles,
  Trophy,
  RotateCcw,
  Crown,
  Check,
  Timer,
} from 'lucide-react';
import {
  CHAOS_BUDDIES,
  DIVE_PACKS,
  PARTY_BOMB_PROMPTS,
  type DivePack,
  type RarityTier,
} from '@/lib/dive';
import { DepthAbyssGauge, HoloTiltCard } from './MotionFX';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { triggerHaptic } from '@/lib/sound';
import { getContrastTextColor } from '@/lib/format';

const EXPLOSION_SHARDS = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.12;
  const dist = 110 + (i % 5) * 42;
  const emojis = ['💥', '🔥', '💣', '⚡', '✨', '💨'];
  return {
    id: i,
    x: Math.round(Math.cos(angle) * dist),
    y: Math.round(Math.sin(angle) * dist),
    rot: (i % 2 === 0 ? 1 : -1) * (140 + i * 19),
    emoji: emojis[i % emojis.length]!,
    delay: (i % 4) * 0.025,
  };
});

interface ClientPrompt {
  id: string;
  packId: string;
  category: string;
  question: string;
  hint: string;
  timeLimitSec: number;
  authorHandle?: string;
}

interface RoundResult {
  promptId: string;
  question: string;
  answer: string;
  depthMeters: number;
  rarityTier: RarityTier;
  rarityPercent: number;
  tierLabel: string;
  tierEmoji: string;
  commentary: string;
  crowdTotal: number;
  crowdTop: Array<{ answer: string; count?: number; percent: number }>;
  recentAnswers?: Array<{ answer: string; depthMeters: number; createdAt: string }>;
}

const LOCAL_STATS_KEY = 'ajeeb_dive_stats_v1';

interface LocalDiveStats {
  streak: number;
  bestStreak: number;
  totalDepth: number;
  lastDay: string | null;
  unlockedSkus: string[];
}

function readLocalStats(): LocalDiveStats {
  if (typeof window === 'undefined') {
    return { streak: 0, bestStreak: 0, totalDepth: 0, lastDay: null, unlockedSkus: [] };
  }
  try {
    const raw = localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) return { streak: 0, bestStreak: 0, totalDepth: 0, lastDay: null, unlockedSkus: [] };
    return { streak: 0, bestStreak: 0, totalDepth: 0, lastDay: null, unlockedSkus: [], ...JSON.parse(raw) };
  } catch {
    return { streak: 0, bestStreak: 0, totalDepth: 0, lastDay: null, unlockedSkus: [] };
  }
}

export function DiveGameClient() {
  const { play } = useSound();
  const { toast } = useToast();

  const [mode, setMode] = useState<'dive' | 'party'>('dive');
  const [selectedPack, setSelectedPack] = useState<string>('daily');
  const [issueNumber, setIssueNumber] = useState<number>(1);
  const [dayKey, setDayKey] = useState<string>('');
  const [prompts, setPrompts] = useState<ClientPrompt[]>([]);
  const [packs, setPacks] = useState<DivePack[]>(DIVE_PACKS);
  const [ownedSkus, setOwnedSkus] = useState<string[]>([]);
  const [stats, setStats] = useState<LocalDiveStats>(() => readLocalStats());
  const [loading, setLoading] = useState(true);

  // Active game state
  const [roundIdx, setRoundIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<RoundResult | null>(null);
  const [history, setHistory] = useState<RoundResult[]>([]);
  const [finished, setFinished] = useState(false);
  const [copied, setCopied] = useState(false);

  // Ask a real community question state
  const [askOpen, setAskOpen] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [newHint, setNewHint] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [asking, setAsking] = useState(false);

  // Party Bomb state (Krillion Puffer-Party inspired!)
  const [bombActive, setBombActive] = useState(false);
  const [bombExploded, setBombExploded] = useState(false);
  const [bombScore, setBombScore] = useState(0);
  const [bombPromptIdx, setBombPromptIdx] = useState(0);
  const [bombInput, setBombInput] = useState('');
  const [bombUsed, setBombUsed] = useState<string[]>([]);
  const [bombFuse, setBombFuse] = useState(10);
  const [bombMaxFuse, setBombMaxFuse] = useState(10);
  const [bombFlash, setBombFlash] = useState<'none' | 'pass' | 'explode'>('none');
  const [resultFlash, setResultFlash] = useState<'none' | 'epic' | 'good' | 'surface'>('none');
  const bombTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadPack = useCallback(async (packId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dive?pack=${encodeURIComponent(packId)}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setIssueNumber(json.data.issueNumber);
        setDayKey(json.data.dayKey);
        setPrompts(json.data.prompts);
        setPacks(json.data.packs);
        const serverSkus: string[] = json.data.unlockedSkus || [];
        const local = readLocalStats();
        setOwnedSkus(Array.from(new Set([...serverSkus, ...local.unlockedSkus])));
        if (json.data.profile) {
          setStats((prev) => ({
            ...prev,
            streak: Math.max(prev.streak, json.data.profile.currentStreak),
            bestStreak: Math.max(prev.bestStreak, json.data.profile.bestStreak),
            totalDepth: Math.max(prev.totalDepth, json.data.profile.totalDepthMeters),
          }));
        }
      } else if (!json.ok) {
        toast(json.error?.message || 'Could not load dive prompts.', 'error');
      }
    } catch {
      toast('Network error loading Dive prompts. Please try again.', 'error');
    } finally {
      setRoundIdx(0);
      setAnswer('');
      setLastResult(null);
      setHistory([]);
      setFinished(false);
      setSecondsLeft(30);
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPack(selectedPack);
  }, [selectedPack, loadPack]);

  // Countdown timer during active prompt
  useEffect(() => {
    if (mode !== 'dive' || loading || finished || lastResult || prompts.length === 0) return;
    if (secondsLeft <= 0) {
      play('error');
      setLastResult({
        promptId: prompts[roundIdx]!.id,
        question: prompts[roundIdx]!.question,
        answer: '(Timed out!)',
        depthMeters: 0,
        rarityTier: 'surface',
        rarityPercent: 100,
        tierLabel: 'OUT OF AIR',
        tierEmoji: '🫧',
        commentary: 'Timer ran out! Speed + weirdness wins the abyss.',
        crowdTotal: 0,
        crowdTop: [],
      });
      return;
    }
    const id = setTimeout(() => {
      setSecondsLeft((s) => s - 1);
      if (secondsLeft <= 6) play('tick');
    }, 1000);
    return () => clearTimeout(id);
  }, [mode, loading, finished, lastResult, prompts, roundIdx, secondsLeft, play]);

  const submitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    const current = prompts[roundIdx];
    if (!current || !answer.trim() || submitting) return;

    setSubmitting(true);
    play('whoosh');
    try {
      const res = await fetch('/api/dive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promptId: current.id,
          packId: selectedPack,
          answer: answer.trim(),
          roundIndex: roundIdx,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not score answer.', 'error');
        return;
      }
      const d = json.data;
      const result: RoundResult = {
        promptId: current.id,
        question: current.question,
        answer: answer.trim(),
        depthMeters: d.depthMeters,
        rarityTier: d.rarityTier,
        rarityPercent: d.rarityPercent,
        tierLabel: d.tierLabel,
        tierEmoji: d.tierEmoji,
        commentary: d.commentary,
        crowdTotal: Number(d.crowdTotal ?? 1),
        crowdTop: d.crowdTop || [],
        recentAnswers: d.recentAnswers || [],
      };
      setLastResult(result);
      setHistory((prev) => [...prev, result]);
      if (d.depthMeters >= 3400) {
        play('reveal');
        setResultFlash('epic');
      } else if (d.depthMeters >= 1500) {
        play('coin');
        setResultFlash('good');
      } else {
        play('stamp');
        setResultFlash('surface');
      }
      setTimeout(() => setResultFlash('none'), 550);

      // Update local streak + total depth
      setStats((prev) => {
        const nextTotal = prev.totalDepth + d.depthMeters;
        const nextStreak = prev.lastDay === dayKey ? Math.max(1, prev.streak) : prev.streak + 1;
        const next: LocalDiveStats = {
          ...prev,
          streak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          totalDepth: nextTotal,
          lastDay: dayKey || prev.lastDay,
        };
        try {
          localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch {
      toast('Could not submit answer — check connection and try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const submitCommunityQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim() || asking) return;
    setAsking(true);
    try {
      const res = await fetch('/api/dive', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: newQuestion.trim(),
          hint: newHint.trim() || undefined,
          authorHandle: newHandle.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not post question.', 'error');
        return;
      }
      play('stamp');
      toast('Your real question is LIVE in Community Questions! 🦑', 'success');
      setNewQuestion('');
      setNewHint('');
      setAskOpen(false);
      if (selectedPack === 'community') {
        await loadPack('community');
      } else {
        setSelectedPack('community');
      }
    } catch {
      toast('Network error posting your question.', 'error');
    } finally {
      setAsking(false);
    }
  };

  const nextRound = () => {
    play('click');
    if (roundIdx + 1 >= prompts.length) {
      setFinished(true);
      setLastResult(null);
      play('reveal');
      return;
    }
    setRoundIdx((i) => i + 1);
    setAnswer('');
    setLastResult(null);
    setSecondsLeft(prompts[roundIdx + 1]?.timeLimitSec || 30);
  };

  const totalRunDepth = history.reduce((acc, r) => acc + r.depthMeters, 0);
  const emojiStrip = history.map((r) => r.tierEmoji).join('');

  const shareScorecard = async () => {
    const text = [
      `🦑 AJEEB DIVE #${issueNumber} (${selectedPack.toUpperCase()})`,
      `${emojiStrip}  ${totalRunDepth.toLocaleString()}m DEEP`,
      `Streak: ${stats.streak}🔥 · Can you go weirder?`,
      `https://ajeeb.lol/dive`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      play('stamp');
      toast('Spoiler-free scorecard copied! Paste it in Reels / WhatsApp / X.', 'success');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast('Copy failed — screenshot your scorecard!', 'info');
    }
  };

  const isPackUnlocked = (pack: DivePack) => {
    if (!pack.isPremium) return true;
    return (
      ownedSkus.includes('ajeeb_pass_monthly') ||
      ownedSkus.includes('pack_all_bundle') ||
      (pack.sku ? ownedSkus.includes(pack.sku) : false)
    );
  };

  const unlockPackQuick = async (sku: string) => {
    play('coin');
    const res = await fetch('/api/store/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sku }),
    });
    const json = await res.json();
    if (json.ok) {
      const nextSkus = Array.from(new Set([...ownedSkus, sku]));
      setOwnedSkus(nextSkus);
      const local = readLocalStats();
      localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify({ ...local, unlockedSkus: nextSkus }));
      toast(`Unlocked ${json.data.name} (Sandbox)! Dive in!`, 'success');
    } else {
      toast(json.error?.message || 'Unlock failed.', 'error');
    }
  };

  // Party Bomb loop
  const startBomb = () => {
    play('whoosh');
    triggerHaptic('bomb_pass');
    const initialFuse = 9 + Math.floor(Math.random() * 5);
    setBombActive(true);
    setBombExploded(false);
    setBombFlash('none');
    setBombScore(0);
    setBombUsed([]);
    setBombInput('');
    setBombPromptIdx(Math.floor(Math.random() * PARTY_BOMB_PROMPTS.length));
    setBombFuse(initialFuse);
    setBombMaxFuse(initialFuse);
  };

  useEffect(() => {
    if (!bombActive || bombExploded) return;
    bombTimerRef.current = setInterval(() => {
      setBombFuse((f) => {
        if (f <= 1) {
          setBombExploded(true);
          setBombActive(false);
          setBombFlash('explode');
          play('explosion');
          setTimeout(() => setBombFlash('none'), 900);
          return 0;
        }
        if (f <= 4) {
          play('bomb_tick');
        } else {
          play('tick');
        }
        return f - 1;
      });
    }, 1000);
    return () => {
      if (bombTimerRef.current) clearInterval(bombTimerRef.current);
    };
  }, [bombActive, bombExploded, play]);

  const passBomb = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = bombInput.trim().toLowerCase();
    if (cleaned.length < 2) {
      play('error');
      return;
    }
    if (bombUsed.includes(cleaned)) {
      play('error');
      toast('Already used! Think faster!', 'error');
      return;
    }
    play('bomb_pass');
    setBombFlash('pass');
    setTimeout(() => setBombFlash('none'), 320);
    setBombUsed((prev) => [cleaned, ...prev.slice(0, 7)]);
    const nextScore = bombScore + 1;
    const nextFuse = Math.max(4, 9 - Math.floor(nextScore / 3));
    setBombScore(nextScore);
    setBombInput('');
    setBombPromptIdx((i) => (i + 1) % PARTY_BOMB_PROMPTS.length);
    setBombFuse(nextFuse);
    setBombMaxFuse(nextFuse);
  };

  const currentPrompt = prompts[roundIdx];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 md:py-12">
      {/* Top Header + Mode Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="kb-pill bg-acid text-[#0f0f0f] -rotate-1">
              <Sparkles className="w-3.5 h-3.5" /> Daily Dive #{issueNumber}
            </span>
            <span className="kb-pill bg-coral text-white">
              <Flame className="w-3.5 h-3.5" /> {stats.streak} Day Streak
            </span>
            <span className="kb-pill bg-surface">
              {stats.totalDepth.toLocaleString()}m Lifetime
            </span>
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl md:text-6xl tracking-tight leading-[0.96]">
            Ajeeb <span className="text-coral">Dive</span>
          </h1>
          <p className="text-sm sm:text-base text-muted mt-2 max-w-xl">
            Type the <strong>rarest</strong> real answer you can think of. Basic answers stay at the surface; weird deep cuts plunge to <strong>One in an Ajeeb (5,000m+)</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('dive')}
            className={`kb-btn text-sm ${mode === 'dive' ? 'bg-acid text-[#0f0f0f]' : 'bg-surface'}`}
          >
            <Trophy className="w-4 h-4" /> Daily Dive
          </button>
          <button
            type="button"
            onClick={() => setMode('party')}
            className={`kb-btn text-sm ${mode === 'party' ? 'bg-coral text-white' : 'bg-surface'}`}
          >
            <Bomb className="w-4 h-4" /> Chaos Bomb
          </button>
        </div>
      </div>

      {mode === 'dive' ? (
        <>
          {/* Pack selector pills + Ask Question CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {packs.map((p) => {
                const unlocked = isPackUnlocked(p);
                const active = selectedPack === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      if (!unlocked) {
                        toast('Unlock this pack or grab Ajeeb+ Pass below!', 'info');
                        return;
                      }
                      setSelectedPack(p.id);
                    }}
                    style={
                      active
                        ? { backgroundColor: p.color, color: getContrastTextColor(p.color) }
                        : undefined
                    }
                    className={`kb-pill shrink-0 py-2 px-3.5 cursor-pointer ${
                      active ? 'shadow-sticker-sm border-[#0f0f0f]' : 'bg-surface text-ink hover:bg-surface-2'
                    }`}
                  >
                    {!unlocked && <Lock className="w-3 h-3" />}
                    {p.name}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setAskOpen((o) => !o)}
              className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-xs py-2 px-3.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" /> {askOpen ? 'Close Composer' : '+ Ask a Real Question'}
            </button>
          </div>

          {askOpen && (
            <form
              onSubmit={submitCommunityQuestion}
              className="kb-card bg-surface p-5 mb-6 space-y-3 border-2 border-border"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-black text-lg">Ask the Ajeeb Community a Question</h3>
                <span className="kb-pill bg-sky text-[#0f0f0f] text-[10px]">100% REAL HUMANS</span>
              </div>
              <input
                type="text"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
                placeholder="e.g. Name the weirdest thing you've bought at 2 AM..."
                maxLength={140}
                required
                className="kb-input font-display font-bold"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={newHint}
                  onChange={(e) => setNewHint(e.target.value)}
                  placeholder="Optional hint (e.g. Skip food delivery!)"
                  maxLength={100}
                  className="kb-input text-sm"
                />
                <input
                  type="text"
                  value={newHandle}
                  onChange={(e) => setNewHandle(e.target.value)}
                  placeholder="Your @handle (optional)"
                  maxLength={28}
                  className="kb-input text-sm font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={asking || newQuestion.trim().length < 8}
                className="kb-btn bg-acid text-[#0f0f0f] text-sm"
              >
                <Send className="w-4 h-4" /> {asking ? 'Publishing...' : 'Publish Live Question'}
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main Interactive Play Stage */}
            <div className="lg:col-span-7">
              <motion.div
                animate={
                  resultFlash === 'epic'
                    ? { scale: [1, 1.025, 0.99, 1], x: [-5, 5, -3, 3, 0] }
                    : resultFlash === 'good'
                    ? { scale: [1, 1.015, 1] }
                    : resultFlash === 'surface'
                    ? { x: [-4, 4, -2, 2, 0] }
                    : {}
                }
                transition={{ duration: 0.35 }}
                className={`kb-card bg-surface p-5 sm:p-7 relative overflow-hidden transition-shadow ${
                  resultFlash === 'epic'
                    ? 'ring-4 ring-berry'
                    : resultFlash === 'good'
                    ? 'ring-4 ring-acid'
                    : ''
                }`}
              >
                {loading ? (
                  <div className="h-64 animate-pulse rounded-xl bg-surface-2" />
                ) : finished ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="kb-pill bg-acid text-[#0f0f0f]">DIVE COMPLETE</span>
                      <span className="font-mono font-black text-2xl text-coral">
                        {totalRunDepth.toLocaleString()}m TOTAL
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-[#0f0f0f] text-[#faf6eb] border-2 border-border font-mono text-sm space-y-2">
                      <p className="text-acid font-black">
                        🦑 AJEEB DIVE #{issueNumber} · {totalRunDepth.toLocaleString()}m
                      </p>
                      <p className="text-2xl tracking-widest">{emojiStrip}</p>
                      <div className="space-y-1 pt-2 border-t border-white/15 text-xs">
                        {history.map((h, i) => (
                          <div key={i} className="flex items-center justify-between gap-2">
                            <span className="truncate">
                              {h.tierEmoji} {h.answer}
                            </span>
                            <span className="text-acid shrink-0">
                              {h.depthMeters.toLocaleString()}m ({h.rarityPercent}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <button type="button" onClick={shareScorecard} className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] text-sm">
                        {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                        {copied ? 'Copied Scorecard!' : 'Share Spoiler-Free Result'}
                      </button>
                      <button type="button" onClick={() => loadPack(selectedPack)} className="kb-btn bg-surface text-sm">
                        <RotateCcw className="w-4 h-4" /> Dive Again
                      </button>
                      <Link href="/sponsor" className="kb-btn bg-coral text-white text-sm">
                        <Crown className="w-4 h-4" /> Unlock All Packs
                      </Link>
                    </div>
                  </motion.div>
                ) : currentPrompt ? (
                  <div className="space-y-5">
                    {/* Round progress + countdown */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f]">
                          Round {roundIdx + 1} / {prompts.length}
                        </span>
                        <span className="kb-pill bg-paper">{currentPrompt.category}</span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-mono font-black text-base px-2.5 py-1 rounded-lg border-2 border-border ${
                          secondsLeft <= 7 ? 'bg-coral text-white animate-pulse' : 'bg-paper'
                        }`}
                      >
                        <Timer className="w-4 h-4" /> {secondsLeft}s
                      </span>
                    </div>

                    <h2 className="font-display font-black text-2xl sm:text-3xl leading-tight">
                      {currentPrompt.question}
                    </h2>
                    <p className="text-xs font-mono text-muted">💡 {currentPrompt.hint}</p>

                    <AnimatePresence mode="wait">
                      {!lastResult ? (
                        <motion.form
                          key="form"
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          onSubmit={submitAnswer}
                          className="space-y-3"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={answer}
                            onChange={(e) => setAnswer(e.target.value)}
                            placeholder="Type your rarest answer..."
                            maxLength={60}
                            className="kb-input text-base sm:text-lg font-display font-bold py-3.5"
                          />
                          <button
                            type="submit"
                            disabled={submitting || !answer.trim()}
                            className="kb-btn kb-btn-shine bg-coral text-white w-full text-base py-3.5"
                          >
                            <Send className="w-4 h-4" />
                            {submitting ? 'Plunging...' : 'LOCK IN & PLUNGE'}
                          </button>
                        </motion.form>
                      ) : (
                        <motion.div
                          key="result"
                          initial={{ opacity: 0, scale: 0.94 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="space-y-4 p-4 rounded-xl bg-paper border-2 border-border"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="kb-pill bg-acid text-[#0f0f0f]">
                              {lastResult.tierEmoji} {lastResult.tierLabel}
                            </span>
                            <span className="font-mono font-black text-lg">
                              +{lastResult.depthMeters.toLocaleString()}m · Top {lastResult.rarityPercent}% rare
                            </span>
                          </div>
                          <p className="text-sm font-medium">{lastResult.commentary}</p>

                          <div className="pt-2 border-t border-border/25">
                            {lastResult.crowdTotal <= 1 ? (
                              <p className="text-[11px] font-mono text-muted">
                                👑 You&apos;re the first real human to answer this prompt! Share it to see what others guess.
                              </p>
                            ) : (
                              <>
                                <p className="text-[11px] font-mono uppercase text-muted mb-1.5">
                                  Live Real Crowd Answers ({lastResult.crowdTotal} total):
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {lastResult.crowdTop.map((c) => (
                                    <span key={c.answer} className="kb-pill bg-surface text-[10px]">
                                      {c.answer} ({c.percent}%)
                                    </span>
                                  ))}
                                </div>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={nextRound}
                            className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] w-full text-sm py-3"
                          >
                            {roundIdx + 1 >= prompts.length ? 'See Final Scorecard →' : 'Next Prompt →'}
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="text-center py-10 space-y-4">
                    <p className="font-display font-black text-2xl">
                      No community questions posted yet!
                    </p>
                    <p className="text-sm text-muted max-w-md mx-auto">
                      Zero fake bot prompts here. Be the first real human to ask an unhinged question for everyone to answer.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAskOpen(true)}
                      className="kb-btn bg-acid text-[#0f0f0f] text-sm"
                    >
                      <Sparkles className="w-4 h-4" /> Ask the First Question
                    </button>
                  </div>
                )}
              </motion.div>
            </div>

            {/* Right: Live Animated Abyss Depth Gauge */}
            <div className="lg:col-span-5 space-y-4">
              <DepthAbyssGauge
                depthMeters={lastResult ? lastResult.depthMeters : finished ? Math.round(totalRunDepth / Math.max(1, history.length)) : 0}
                tierLabel={lastResult ? lastResult.tierLabel : finished ? 'AVG DEPTH' : 'READY TO PLUNGE'}
                tierEmoji={lastResult ? lastResult.tierEmoji : '🤿'}
                plunging={submitting}
              />

              {/* Unlockable Chaos Buddies Shelf */}
              <div className="kb-card p-5 bg-surface">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-black text-base">Unlockable Chaos Buddies</h3>
                  <span className="font-mono text-[11px] text-muted">Streak &amp; Depth</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {CHAOS_BUDDIES.map((b) => {
                    const unlocked =
                      (!b.minStreak && !b.minTotalDepth) ||
                      (b.minStreak ? stats.streak >= b.minStreak : false) ||
                      (b.minTotalDepth ? stats.totalDepth >= b.minTotalDepth : false) ||
                      ownedSkus.includes('pack_all_bundle');
                    return (
                      <div
                        key={b.id}
                        title={`${b.name} — ${b.unlockRule}`}
                        className={`p-2 rounded-xl border-2 border-border text-center transition-transform hover:scale-105 ${
                          unlocked ? 'bg-paper' : 'bg-surface-2 opacity-50 grayscale'
                        }`}
                      >
                        <div className="text-2xl">{b.emoji}</div>
                        <p className="font-mono text-[9px] font-bold truncate mt-1">{b.name}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Premium Packs Upsell Row */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {packs
              .filter((p) => p.isPremium)
              .map((p) => {
                const unlocked = isPackUnlocked(p);
                return (
                  <HoloTiltCard key={p.id}>
                    <div className="kb-card p-5 bg-surface h-full flex flex-col">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className="kb-pill border-[#0f0f0f]"
                          style={{ backgroundColor: p.color, color: getContrastTextColor(p.color) }}
                        >
                          {unlocked ? 'UNLOCKED' : p.badge}
                        </span>
                      </div>
                      <h3 className="font-display font-black text-xl mb-1.5">{p.name}</h3>
                      <p className="text-xs text-muted flex-1 mb-4">{p.tagline}</p>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => setSelectedPack(p.id)}
                          className="kb-btn bg-acid text-[#0f0f0f] text-xs w-full"
                        >
                          Play This Pack →
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => unlockPackQuick('pack_all_bundle')}
                          className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-xs w-full"
                        >
                          <Lock className="w-3.5 h-3.5" /> Unlock All Packs (₹149 Sandbox)
                        </button>
                      )}
                    </div>
                  </HoloTiltCard>
                );
              })}
          </div>
        </>
      ) : (
        /* PARTY BOMB MODE (Explosive Chaos Hot Potato) */
        <div className="max-w-2xl mx-auto relative">
          {/* Full-screen shockwave flash on BOOM */}
          <AnimatePresence>
            {bombFlash === 'explode' && (
              <motion.div
                initial={{ opacity: 0.95 }}
                animate={{ opacity: [0.95, 0.7, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
                className="fixed inset-0 z-50 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,184,0,0.85) 35%, rgba(255,77,31,0.75) 75%, rgba(0,0,0,0.6) 100%)',
                }}
              />
            )}
          </AnimatePresence>

          <motion.div
            animate={
              bombFlash === 'explode'
                ? {
                    x: [-18, 18, -14, 14, -10, 10, -5, 5, 0],
                    y: [-12, 14, -10, 10, -6, 6, 0],
                    rotate: [-3, 3, -2.5, 2.5, -1, 1, 0],
                  }
                : bombFlash === 'pass'
                ? { scale: [1, 1.03, 1] }
                : bombActive && bombFuse <= 3
                ? { x: [-3, 3, -3, 3, 0] }
                : {}
            }
            transition={{
              duration: bombFlash === 'explode' ? 0.55 : bombFlash === 'pass' ? 0.22 : 0.25,
              repeat: bombActive && bombFuse <= 3 && bombFlash === 'none' ? Infinity : 0,
            }}
            className={`kb-card p-6 sm:p-9 bg-[#111114] text-[#faf6eb] border-border text-center space-y-6 relative overflow-hidden ${
              bombFlash === 'pass'
                ? 'ring-4 ring-acid'
                : bombActive && bombFuse <= 3
                ? 'ring-4 ring-coral'
                : ''
            }`}
          >
            {/* Danger pulsing red vignette when fuse <= 3s */}
            {bombActive && bombFuse <= 3 && (
              <div
                className="absolute inset-0 pointer-events-none animate-pulse"
                style={{
                  boxShadow: 'inset 0 0 80px rgba(255, 77, 31, 0.55)',
                }}
              />
            )}

            {/* Instant "+1 PASSED!" badge flash */}
            <AnimatePresence>
              {bombFlash === 'pass' && (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.8 }}
                  animate={{ opacity: 1, y: -14, scale: 1.1 }}
                  exit={{ opacity: 0, y: -30 }}
                  transition={{ duration: 0.3 }}
                  className="absolute top-4 right-5 z-20 kb-pill bg-acid text-[#0f0f0f] font-black text-xs"
                >
                  ⚡ +1 PASSED!
                </motion.div>
              )}
            </AnimatePresence>

            {/* Expanding shockwave ring + 22 flying explosion shards */}
            <AnimatePresence>
              {bombExploded && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
                  <motion.div
                    initial={{ scale: 0.1, opacity: 0.95 }}
                    animate={{ scale: 3.4, opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    className="w-40 h-40 rounded-full border-[10px] border-mango"
                  />
                  {EXPLOSION_SHARDS.map((s) => (
                    <motion.span
                      key={s.id}
                      initial={{ x: 0, y: 0, scale: 0.3, opacity: 1, rotate: 0 }}
                      animate={{ x: s.x, y: s.y, scale: [0.6, 1.4, 0.4], opacity: [1, 1, 0], rotate: s.rot }}
                      transition={{ duration: 0.85, delay: s.delay, ease: 'easeOut' }}
                      className="absolute text-2xl sm:text-3xl select-none"
                    >
                      {s.emoji}
                    </motion.span>
                  ))}
                </div>
              )}
            </AnimatePresence>

            <span className="kb-pill bg-coral text-white border-[#0f0f0f] relative z-10">
              <Bomb className="w-3.5 h-3.5" /> Rapid-Fire Hot Potato
            </span>

            {!bombActive && !bombExploded ? (
              <div className="relative z-10 space-y-5">
                <div className="text-6xl animate-float">💣</div>
                <h2 className="font-display font-black text-3xl sm:text-4xl">
                  Chaos Bomb Party
                </h2>
                <p className="text-sm text-[#faf6eb]/80 max-w-md mx-auto">
                  Pass the phone around with friends (or play solo). Type a fresh answer before the hidden fuse blows. Every round gets faster!
                </p>
                <button type="button" onClick={startBomb} className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] text-lg px-8 py-3.5">
                  LIGHT THE FUSE 🔥
                </button>
              </div>
            ) : bombExploded ? (
              <motion.div
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="relative z-10 space-y-5"
              >
                <div className="text-7xl">💥</div>
                <h2 className="font-display font-black text-5xl text-coral tracking-tight">BOOM!</h2>
                <p className="font-mono text-lg text-acid font-bold">
                  Survived {bombScore} {bombScore === 1 ? 'round' : 'rounds'}!
                </p>
                <button type="button" onClick={startBomb} className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] px-7 py-3">
                  Play Again 🔥 →
                </button>
              </motion.div>
            ) : (
              <div className="relative z-10 space-y-5">
                {/* Live burning fuse bar */}
                <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden border border-white/15">
                  <motion.div
                    className={`h-full ${bombFuse <= 3 ? 'bg-coral' : 'bg-acid'}`}
                    animate={{ width: `${Math.max(4, Math.round((bombFuse / Math.max(1, bombMaxFuse)) * 100))}%` }}
                    transition={{ duration: 0.35 }}
                  />
                </div>

                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-acid font-bold">STREAK: {bombScore}</span>
                  <motion.span
                    animate={bombFuse <= 3 ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                    transition={{ duration: 0.4, repeat: bombFuse <= 3 ? Infinity : 0 }}
                    className={`font-black text-lg ${bombFuse <= 3 ? 'text-coral' : 'text-white'}`}
                  >
                    💣 {bombFuse}s
                  </motion.span>
                </div>

                <h2 className="font-display font-black text-2xl sm:text-3xl leading-snug">
                  {PARTY_BOMB_PROMPTS[bombPromptIdx]}
                </h2>
                <form onSubmit={passBomb} className="flex gap-2">
                  <input
                    autoFocus
                    value={bombInput}
                    onChange={(e) => setBombInput(e.target.value)}
                    placeholder="Type fast & hit Enter..."
                    className="kb-input text-base font-display font-bold"
                  />
                  <button type="submit" className="kb-btn bg-acid text-[#0f0f0f] border-[#0f0f0f] px-5 shrink-0">
                    PASS!
                  </button>
                </form>
                {bombUsed.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {bombUsed.map((u) => (
                      <span key={u} className="px-2 py-0.5 rounded bg-white/10 text-xs font-mono">
                        {u}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </div>
  );
}
