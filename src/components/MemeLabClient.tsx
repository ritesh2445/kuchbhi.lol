'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Download, Send, Crown, Flame, Sparkles } from 'lucide-react';
import { formatRelativeTime, getContrastTextColor } from '@/lib/format';
import { MEME_CROWN_PRICES } from '@/lib/store';
import { useCurrency } from './CurrencyProvider';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';

interface MemeItem {
  id: string;
  authorHandle: string;
  templateId: string;
  topText: string;
  bottomText: string;
  bgColor: string;
  isCrowned: boolean;
  fire: number;
  skull: number;
  createdAt: string;
}

const TEMPLATES = [
  { id: 'delulu', label: 'Delulu Receipt', badge: 'CERTIFIED DELULU', emoji: '💅', defaultColor: '#FF2E93' },
  { id: 'brainrot', label: '2AM Brainrot', badge: '2AM THOUGHT', emoji: '🧠', defaultColor: '#C8FF00' },
  { id: 'redflag', label: 'Red Flag Alert', badge: '🚩 RED FLAG', emoji: '🚩', defaultColor: '#FF4D1F' },
  { id: 'mainchar', label: 'Main Character', badge: 'MAIN CHARACTER', emoji: '👑', defaultColor: '#FFB800' },
  { id: 'unpopular', label: 'Hot Take', badge: 'UNPOPULAR OPINION', emoji: '🔥', defaultColor: '#00D4FF' },
  { id: 'roast', label: 'Roast Card', badge: 'ROASTED LIVE', emoji: '💀', defaultColor: '#8B5CF6' },
] as const;

const COLORS = ['#C8FF00', '#FF2E93', '#00D4FF', '#FFB800', '#8B5CF6', '#FF4D1F'] as const;

export function MemeLabClient() {
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const crownPrice = formatPrice(MEME_CROWN_PRICES);

  const [memes, setMemes] = useState<MemeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [templateId, setTemplateId] = useState<(typeof TEMPLATES)[number]['id']>('delulu');
  const [bgColor, setBgColor] = useState<(typeof COLORS)[number]>('#FF2E93');
  const [topText, setTopText] = useState('ME: I WILL SLEEP AT 11 PM TONIGHT');
  const [bottomText, setBottomText] = useState('ALSO ME AT 3:14 AM ON AJEEB.LOL');
  const [handle, setHandle] = useState('');
  const [isCrowned, setIsCrowned] = useState(false);
  const [posting, setPosting] = useState(false);

  const activeTemplate = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0]!;
  const fgColor = getContrastTextColor(bgColor);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/memes?limit=18', { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setMemes(json.data.memes || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const downloadPng = () => {
    play('stamp');
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background card
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 1080, 1080);

    // Bold zine border
    ctx.strokeStyle = '#0F0F0F';
    ctx.lineWidth = 24;
    ctx.strokeRect(24, 24, 1032, 1032);

    // Top badge
    ctx.fillStyle = '#0F0F0F';
    ctx.fillRect(72, 72, 460, 74);
    ctx.fillStyle = '#C8FF00';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`${activeTemplate.emoji} ${activeTemplate.badge}`, 98, 121);

    // Helper to wrap text cleanly
    const drawWrapped = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, font: string, color: string) => {
      ctx.font = font;
      ctx.fillStyle = color;
      const words = text.split(' ');
      let line = '';
      let cy = y;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, x, cy);
          line = word;
          cy += lineHeight;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, x, cy);
    };

    drawWrapped(topText.toUpperCase(), 76, 300, 928, 92, '900 76px sans-serif', fgColor);
    if (bottomText.trim()) {
      drawWrapped(bottomText, 76, 670, 928, 66, '700 50px sans-serif', fgColor);
    }

    // Viral footer watermark (free distribution on IG/TikTok/X!)
    ctx.fillStyle = '#0F0F0F';
    ctx.fillRect(0, 946, 1080, 134);
    ctx.fillStyle = '#C8FF00';
    ctx.font = 'bold 36px monospace';
    ctx.fillText('MADE ON AJEEB.LOL  ·  LIFE IS BORING. AJEEB ISN\'T.', 72, 1022);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ajeeb-meme-${Date.now()}.png`;
    a.click();
    toast('Downloaded 1080×1080 PNG ready for Reels, TikTok & X!', 'success');
  };

  const publishMeme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topText.trim() || posting) return;
    setPosting(true);
    try {
      const res = await fetch('/api/memes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorHandle: handle.trim() || undefined,
          templateId,
          topText: topText.trim(),
          bottomText: bottomText.trim(),
          bgColor,
          isCrowned,
          currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not publish meme.', 'error');
        return;
      }
      play(isCrowned ? 'reveal' : 'stamp');
      setMemes((prev) => [json.data as MemeItem, ...prev]);
      setIsCrowned(false);
      toast(
        isCrowned ? `👑 Crowned #1 Meme of the Day (${crownPrice} Sandbox)!` : 'Posted to the Global Meme Wall! 🔥',
        'success'
      );
    } catch {
      toast('Network error publishing meme.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const vote = async (id: string, kind: 'fire' | 'skull') => {
    play('pop');
    setMemes((prev) => prev.map((m) => (m.id === id ? { ...m, [kind]: m[kind] + 1 } : m)));
    await fetch('/api/memes', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, vote: kind }),
    }).catch(() => {});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 md:py-12 space-y-12">
      {/* Header */}
      <div className="max-w-3xl">
        <span className="kb-pill bg-acid text-[#0f0f0f] -rotate-1 mb-3">
          <Sparkles className="w-3.5 h-3.5" /> Global Gen-Z Meme Studio
        </span>
        <h1 className="font-display font-black text-4xl sm:text-5xl md:text-6xl tracking-tight leading-[0.95]">
          Ajeeb <span className="text-coral">Meme Lab</span>
        </h1>
        <p className="text-sm sm:text-base text-muted mt-2">
          Create chaotic roast cards &amp; memes in 5 seconds. Download 1080×1080 PNGs for TikTok, Reels &amp; X, or drop them on the Global Meme Wall.
        </p>
      </div>

      {/* Studio: Live Preview + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Meme Card Preview */}
        <div className="lg:col-span-5">
          <div
            style={{ backgroundColor: bgColor, color: fgColor }}
            className="kb-card p-6 sm:p-8 aspect-square flex flex-col justify-between relative overflow-hidden border-[3px] border-[#0f0f0f]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f]">
                {activeTemplate.emoji} {activeTemplate.badge}
              </span>
              {isCrowned && (
                <span className="kb-pill bg-mango text-[#0f0f0f] border-[#0f0f0f]">
                  👑 CROWNED #1
                </span>
              )}
            </div>

            <div className="space-y-3 my-auto py-4">
              <p className="font-display font-black text-2xl sm:text-3xl leading-tight uppercase break-words">
                {topText || 'TYPE YOUR CHAOTIC HEADLINE...'}
              </p>
              {bottomText && (
                <p className="font-display font-bold text-base sm:text-lg opacity-90 break-words">
                  {bottomText}
                </p>
              )}
            </div>

            <div className="pt-3 border-t-2 border-dashed border-black/25 flex items-center justify-between font-mono text-[11px] font-bold">
              <span>{handle.trim() ? (handle.startsWith('@') ? handle : `@${handle}`) : '@ajeeb_human'}</span>
              <span className="px-2 py-0.5 rounded bg-[#0f0f0f] text-acid">AJEEB.LOL</span>
            </div>
          </div>
        </div>

        {/* Form Controls */}
        <form onSubmit={publishMeme} className="lg:col-span-7 kb-card p-5 sm:p-7 bg-surface space-y-5">
          <div>
            <span className="kb-label">Pick a Viral Template</span>
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTemplateId(t.id);
                    setBgColor(t.defaultColor);
                    play('click');
                  }}
                  className={`kb-pill cursor-pointer py-1.5 px-3 ${
                    templateId === t.id ? 'bg-[#0f0f0f] text-acid border-[#0f0f0f]' : 'bg-paper text-ink'
                  }`}
                >
                  {t.emoji} {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="kb-label" htmlFor="memeTop">Main Punchline / Headline</label>
            <input
              id="memeTop"
              type="text"
              maxLength={120}
              required
              value={topText}
              onChange={(e) => setTopText(e.target.value)}
              className="kb-input font-display font-bold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="kb-label" htmlFor="memeBottom">Sub-caption (optional)</label>
              <input
                id="memeBottom"
                type="text"
                maxLength={140}
                value={bottomText}
                onChange={(e) => setBottomText(e.target.value)}
                className="kb-input"
              />
            </div>
            <div>
              <label className="kb-label" htmlFor="memeHandle">Your @handle</label>
              <input
                id="memeHandle"
                type="text"
                maxLength={28}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@your_handle"
                className="kb-input font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setBgColor(c)}
                  style={{ backgroundColor: c }}
                  aria-label={`Color ${c}`}
                  className={`w-7 h-7 rounded-full border-2 border-[#0f0f0f] cursor-pointer transition-transform ${
                    bgColor === c ? 'scale-125 ring-2 ring-ink' : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                play('coin');
                setIsCrowned((v) => !v);
              }}
              className={`kb-pill py-1.5 px-3 cursor-pointer ${
                isCrowned ? 'bg-mango text-[#0f0f0f] border-[#0f0f0f]' : 'bg-paper text-ink'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              {isCrowned ? `👑 Crown #1 (${crownPrice})` : `Crown #1 Meme · ${crownPrice}`}
            </button>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button type="button" onClick={downloadPng} className="kb-btn bg-acid text-[#0f0f0f] text-sm">
              <Download className="w-4 h-4" /> Download PNG (Reels / X)
            </button>
            <button
              type="submit"
              disabled={posting || !topText.trim()}
              className={`kb-btn text-sm ${
                isCrowned ? 'bg-mango text-[#0f0f0f]' : 'bg-coral text-white'
              }`}
            >
              <Send className="w-4 h-4" />
              {posting ? 'Posting...' : isCrowned ? `Post & Crown · ${crownPrice}` : 'Post to Global Meme Wall'}
            </button>
          </div>
        </form>
      </div>

      {/* Live Community Meme Wall */}
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-black text-3xl flex items-center gap-2">
            <Flame className="w-7 h-7 text-coral" /> Global Meme Wall
          </h2>
          <span className="kb-pill bg-surface text-ink">{memes.length} Live Memes</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="kb-card h-64 animate-pulse" />
            ))}
          </div>
        ) : memes.length === 0 ? (
          <div className="kb-card p-10 bg-surface text-center space-y-2">
            <p className="font-display font-black text-2xl">No memes posted yet!</p>
            <p className="text-sm text-muted">
              Zero fake bot memes — make the first viral card above and claim the wall.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {memes.map((m) => {
              const fg = getContrastTextColor(m.bgColor);
              return (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  style={{ backgroundColor: m.bgColor, color: fg }}
                  className={`kb-card p-5 flex flex-col justify-between min-h-[240px] ${
                    m.isCrowned ? 'ring-4 ring-mango shadow-sticker-lg' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f] text-[10px]">
                      {m.isCrowned ? '👑 CROWNED #1' : m.templateId.toUpperCase()}
                    </span>
                    <span className="font-mono text-[10px] opacity-80">{formatRelativeTime(m.createdAt)}</span>
                  </div>

                  <div className="space-y-1.5 my-2">
                    <p className="font-display font-black text-xl leading-snug uppercase break-words">{m.topText}</p>
                    {m.bottomText && <p className="font-display font-bold text-sm opacity-90">{m.bottomText}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-black/20">
                    <span className="font-mono text-xs font-bold truncate">{m.authorHandle}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => vote(m.id, 'fire')}
                        className="px-2.5 py-1 rounded-lg bg-black/15 hover:bg-black/25 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                      >
                        🔥 {m.fire}
                      </button>
                      <button
                        type="button"
                        onClick={() => vote(m.id, 'skull')}
                        className="px-2.5 py-1 rounded-lg bg-black/15 hover:bg-black/25 font-mono text-xs font-bold cursor-pointer active:scale-90 transition-transform"
                      >
                        💀 {m.skull}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
