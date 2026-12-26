'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Send, Sparkles, Flame } from 'lucide-react';
import { formatRelativeTime, getContrastTextColor } from '@/lib/format';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { useCurrency } from './CurrencyProvider';
import { GOLDEN_PIN_PRICES } from '@/lib/store';

interface ThoughtItem {
  id: string;
  authorHandle: string;
  body: string;
  moodTag: string;
  color: string;
  isGoldenVip?: boolean;
  fire: number;
  skull: number;
  squid: number;
  createdAt: string;
}

const COLORS = ['#C8FF00', '#FF2E93', '#00D4FF', '#FFB800', '#8B5CF6', '#FF4D1F'] as const;
const MOOD_TAGS = [
  'Shower Thought',
  'Hot Take',
  '2AM Confession',
  'Unhinged Idea',
  'Baddie Energy',
] as const;

export function WallOfThoughts() {
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const vipPriceLabel = formatPrice(GOLDEN_PIN_PRICES);
  const [thoughts, setThoughts] = useState<ThoughtItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [body, setBody] = useState('');
  const [handle, setHandle] = useState('');
  const [moodTag, setMoodTag] = useState<(typeof MOOD_TAGS)[number]>('Shower Thought');
  const [color, setColor] = useState<(typeof COLORS)[number]>('#C8FF00');
  const [goldenVip, setGoldenVip] = useState(false);
  const [posting, setPosting] = useState(false);

  const load = useCallback(async (offset = 0, append = false) => {
    try {
      const res = await fetch(`/api/thoughts?limit=9&offset=${offset}`, { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setThoughts((prev) => (append ? [...prev, ...json.data.thoughts] : json.data.thoughts));
        setHasMore(Boolean(json.data.hasMore));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(0, false);
  }, [load]);

  const submitThought = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || posting) return;
    setPosting(true);
    try {
      const res = await fetch('/api/thoughts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorHandle: handle.trim() || undefined,
          body: body.trim(),
          moodTag,
          color,
          goldenVip,
          currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not slap note on wall.', 'error');
        return;
      }
      play(goldenVip ? 'reveal' : 'stamp');
      setThoughts((prev) => [json.data as ThoughtItem, ...prev]);
      setBody('');
      setGoldenVip(false);
      toast(
        goldenVip ? `👑 Pinned as Golden VIP Sticker (${vipPriceLabel} Sandbox)!` : 'Slapped onto the Ajeeb Wall! 🦑',
        'success'
      );
    } catch {
      toast('Network error posting thought. Please try again.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const react = async (id: string, reaction: 'fire' | 'skull' | 'squid') => {
    play('pop');
    setThoughts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [reaction]: t[reaction] + 1 } : t))
    );
    await fetch('/api/thoughts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, reaction }),
    }).catch(() => {});
  };

  return (
    <section className="max-w-7xl mx-auto px-4 mt-20">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <span className="kb-pill bg-berry text-white mb-2 -rotate-1">
            <Sparkles className="w-3.5 h-3.5" /> Open Community Brain Dump
          </span>
          <h2 className="font-display font-black text-3xl md:text-5xl tracking-tight">
            Wall of Unhinged Thoughts
          </h2>
          <p className="text-sm text-muted mt-1">
            Drop a 2AM confession, cursed hot take, or weird bounty idea. No login required — slap a sticker right on the wall.
          </p>
        </div>
      </div>

      {/* Composer */}
      <form onSubmit={submitThought} className="kb-card p-5 sm:p-6 bg-surface mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8">
            <input
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write something gloriously ajeeb... (e.g. 'I would pay ₹299 for someone to narrate my commute')"
              maxLength={280}
              required
              className="kb-input font-display font-bold"
            />
          </div>
          <div className="md:col-span-4">
            <input
              type="text"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              placeholder="Your @handle (optional)"
              maxLength={28}
              className="kb-input font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={moodTag}
              onChange={(e) => setMoodTag(e.target.value as (typeof MOOD_TAGS)[number])}
              aria-label="Thought mood tag"
              className="kb-pill bg-paper cursor-pointer py-1.5"
            >
              {MOOD_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Pick sticker color ${c}`}
                  style={{ backgroundColor: c }}
                  className={`w-6 h-6 rounded-full border-2 border-[#0f0f0f] transition-transform ${
                    color === c ? 'scale-125 ring-2 ring-ink' : 'opacity-75 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border-2 border-border bg-mango/30 cursor-pointer text-xs font-mono font-black">
              <input
                type="checkbox"
                checked={goldenVip}
                onChange={(e) => {
                  setGoldenVip(e.target.checked);
                  if (e.target.checked) play('coin');
                }}
                className="w-4 h-4 accent-coral"
              />
              👑 Pin Golden VIP ({vipPriceLabel})
            </label>

            <button
              type="submit"
              disabled={posting || !body.trim()}
              className={`kb-btn kb-btn-shine text-sm px-5 py-2.5 ${
                goldenVip ? 'bg-mango text-[#0f0f0f]' : 'bg-coral text-white'
              }`}
            >
              <Send className="w-4 h-4" />
              {posting ? 'Slapping...' : goldenVip ? `Pin VIP · ${vipPriceLabel}` : 'Slap Sticker Free'}
            </button>
          </div>
        </div>
      </form>

      {/* Sticky-Note Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="kb-card h-44 animate-pulse" />
          ))}
        </div>
      ) : thoughts.length === 0 ? (
        <div className="kb-card p-8 bg-surface text-center space-y-2">
          <p className="font-display font-black text-xl">The Wall is fresh and empty!</p>
          <p className="text-sm text-muted">
            Zero fake bot notes here — drop the first real thought above and claim the wall.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {thoughts.map((t, idx) => {
              const fg = getContrastTextColor(t.color);
              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.2) }}
                  style={{
                    backgroundColor: t.isGoldenVip ? '#FFB800' : t.color,
                    color: t.isGoldenVip ? '#0F0F0F' : fg,
                  }}
                  className={`kb-card kb-card-hover p-5 flex flex-col justify-between relative ${
                    t.isGoldenVip ? 'ring-4 ring-acid shadow-sticker-lg' : ''
                  } ${
                    idx % 3 === 0 ? 'sm:-rotate-1' : idx % 3 === 1 ? 'sm:rotate-1' : 'sm:-rotate-[0.5deg]'
                  }`}
                >
                  <span
                    className={`kb-tape -top-2 ${idx % 2 === 0 ? 'left-6 -rotate-3' : 'right-6 rotate-3'}`}
                    aria-hidden="true"
                  />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f] text-[10px]">
                        {t.isGoldenVip ? '👑 PINNED VIP' : t.moodTag}
                      </span>
                      <span className="font-mono text-[10px] opacity-80">
                        {formatRelativeTime(t.createdAt)}
                      </span>
                    </div>
                    <p className="font-display font-black text-lg leading-snug mb-4">
                      &ldquo;{t.body}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-black/20">
                    <span className="font-mono text-xs font-bold truncate">{t.authorHandle}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => react(t.id, 'fire')}
                        className="px-2 py-1 rounded-lg bg-black/15 hover:bg-black/25 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                      >
                        🔥 {t.fire}
                      </button>
                      <button
                        type="button"
                        onClick={() => react(t.id, 'skull')}
                        className="px-2 py-1 rounded-lg bg-black/15 hover:bg-black/25 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                      >
                        💀 {t.skull}
                      </button>
                      <button
                        type="button"
                        onClick={() => react(t.id, 'squid')}
                        className="px-2 py-1 rounded-lg bg-black/15 hover:bg-black/25 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                      >
                        🦑 {t.squid}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {hasMore && (
            <div className="text-center mt-8">
              <button
                type="button"
                onClick={() => load(thoughts.length, true)}
                className="kb-btn bg-acid text-[#0f0f0f] text-sm px-6 py-3"
              >
                <Flame className="w-4 h-4" /> Keep Scrolling — Load More Unhinged Thoughts
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
