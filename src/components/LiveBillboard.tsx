'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, Crown, ExternalLink, Sparkles, X, Radio, Zap } from 'lucide-react';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { useCurrency } from './CurrencyProvider';
import { BILLBOARD_PRICES } from '@/lib/store';
import { formatTimeLeft } from '@/lib/format';

interface BillboardShoutout {
  id: string;
  handle: string;
  message: string;
  linkUrl: string | null;
  amountMinor: number;
  expiresAt: string;
  createdAt: string;
}

export function LiveBillboard() {
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const billboardPriceLabel = formatPrice(BILLBOARD_PRICES);
  const [shoutouts, setShoutouts] = useState<BillboardShoutout[]>([]);
  const [sandboxMode, setSandboxMode] = useState(true);
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  const [message, setMessage] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const res = await fetch('/api/billboard', { cache: 'no-store' });
      const json = await res.json();
      if (json.ok && json.data) {
        setShoutouts(json.data.shoutouts || []);
        setSandboxMode(Boolean(json.data.sandboxMode));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
  }, []);

  const current = shoutouts[0] || null;

  const submitTakeover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle.trim() || !message.trim() || submitting) return;
    setSubmitting(true);
    play('coin');
    try {
      const res = await fetch('/api/billboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: handle.trim(),
          message: message.trim(),
          linkUrl: linkUrl.trim(),
          currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not hijack billboard.', 'error');
        return;
      }
      play('reveal');
      setShoutouts((prev) => [json.data as BillboardShoutout, ...prev]);
      setHandle('');
      setMessage('');
      setLinkUrl('');
      setOpen(false);
      toast(
        json.data.sandboxMode
          ? `Billboard hijacked for 24h (Sandbox ${billboardPriceLabel})! Every visitor sees you now 👑`
          : 'Billboard order created!',
        'success'
      );
    } catch {
      toast('Network error submitting billboard takeover. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative rounded-2xl border-[3px] border-[#0f0f0f] shadow-[6px_6px_0px_#ff2e93] overflow-hidden bg-[#09090d] text-[#faf6eb]">
      {/* Animated neon hazard top ticker bar */}
      <div className="bg-acid text-[#0f0f0f] border-b-2 border-[#0f0f0f] py-1 overflow-hidden">
        <div className="flex whitespace-nowrap animate-marquee font-mono font-black text-[10px] sm:text-[11px] tracking-widest">
          {[...Array(6)].map((_, i) => (
            <span key={i} className="mx-4 inline-flex items-center gap-2">
              <Zap className="w-3 h-3 fill-current" />
              GLOBAL NEON JUMBOTRON · HIJACK THIS SCREEN FOR 24H ({billboardPriceLabel}) · SEEN BY EVERY VISITOR
            </span>
          ))}
        </div>
      </div>

      {/* LED Dot-Matrix + Glowing Aura Stage */}
      <div
        className="relative p-5 sm:p-6"
        style={{
          backgroundImage:
            'radial-gradient(rgba(200,255,0,0.16) 1px, transparent 1px), radial-gradient(circle at 12% 20%, rgba(255,46,147,0.32), transparent 42%), radial-gradient(circle at 88% 80%, rgba(0,212,255,0.28), transparent 45%)',
          backgroundSize: '14px 14px, 100% 100%, 100% 100%',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-coral text-white border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                <Radio className="w-3 h-3 animate-pulse" /> ON AIR · LIVE BILLBOARD
              </span>
              {current ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-mango text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                  <Crown className="w-3 h-3" /> {current.handle} · {formatTimeLeft(current.expiresAt).label}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                  ⚡ OPEN SLOT · CLAIM #1 SPOT
                </span>
              )}
            </div>

            {current ? (
              <div className="space-y-1.5">
                <p className="font-display font-black text-2xl sm:text-3xl leading-tight text-white drop-shadow-[2px_2px_0px_#ff2e93] break-words">
                  &ldquo;{current.message}&rdquo;
                </p>
                {current.linkUrl && (
                  <a
                    href={current.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs font-bold text-acid underline decoration-2 underline-offset-2 hover:text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> {current.linkUrl}
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                <p className="font-display font-black text-2xl sm:text-3xl leading-tight text-white drop-shadow-[2px_2px_0px_#ff2e93]">
                  Put your unhinged message, IG handle, or brand right here.
                </p>
                <p className="font-mono text-xs text-[#faf6eb]/75">
                  Pinned above the global feed for 24 hours. Instant takeover — zero approval wait.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05, rotate: -1 }}
              whileTap={{ scale: 0.94 }}
              onClick={() => {
                play('pop');
                setOpen((v) => !v);
              }}
              className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] shadow-[4px_4px_0px_#ff2e93] text-sm px-5 py-3 whitespace-nowrap"
            >
              <Megaphone className="w-4 h-4" />
              {open ? 'Close Panel' : `Hijack Billboard · ${billboardPriceLabel}`}
            </motion.button>
            <span className="font-mono text-[10px] text-white/60 text-center md:text-right">
              {sandboxMode ? 'Instant Sandbox Preview' : 'Instant 24h Live Takeover'}
            </span>
          </div>
        </div>

        {/* Takeover Composer Drawer */}
        <AnimatePresence>
          {open && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={submitTakeover}
              className="mt-5 pt-5 border-t-2 border-dashed border-white/20 space-y-3 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-black text-acid flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> BROADCAST TO THE ENTIRE SITE ({billboardPriceLabel})
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="text-white/70 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  maxLength={28}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="Your @handle or brand"
                  className="sm:col-span-4 kb-input bg-white text-[#0f0f0f] font-mono text-sm"
                />
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Your chaotic shoutout (max 140 chars)..."
                  className="sm:col-span-8 kb-input bg-white text-[#0f0f0f] font-display font-bold text-sm"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="Optional clickable link (https://instagram.com/...)"
                  className="flex-1 kb-input bg-white text-[#0f0f0f] font-mono text-xs"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="kb-btn bg-berry text-white border-[#0f0f0f] text-sm px-6 py-2.5 shrink-0"
                >
                  {submitting ? 'Hijacking...' : `Launch 24h Takeover (${billboardPriceLabel}) →`}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
