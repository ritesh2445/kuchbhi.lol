'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Megaphone, Crown, ExternalLink, Sparkles, X } from 'lucide-react';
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
    <div className="kb-card bg-[#0f0f12] text-[#faf6eb] border-border p-5 sm:p-6 relative overflow-hidden">
      <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-acid/20 blur-3xl pointer-events-none" />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="kb-pill bg-acid text-[#0f0f0f] border-[#0f0f0f]">
              <Megaphone className="w-3.5 h-3.5" /> LIVE BILLBOARD
            </span>
            {current ? (
              <span className="kb-pill bg-mango text-[#0f0f0f] border-[#0f0f0f]">
                <Crown className="w-3 h-3" /> Owned by {current.handle} · {formatTimeLeft(current.expiresAt).label}
              </span>
            ) : (
              <span className="kb-pill bg-coral text-white border-[#0f0f0f]">
                UNCLAIMED · BE FIRST!
              </span>
            )}
          </div>

          {current ? (
            <div className="space-y-1.5">
              <p className="font-display font-black text-xl sm:text-2xl leading-snug text-white">
                &ldquo;{current.message}&rdquo;
              </p>
              {current.linkUrl && (
                <a
                  href={current.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-xs text-acid underline hover:text-white"
                >
                  {current.linkUrl} <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ) : (
            <p className="font-display font-black text-xl sm:text-2xl leading-snug">
              Hijack this giant homepage billboard with your @handle, meme, startup, or birthday roast for just <span className="text-acid">{billboardPriceLabel}</span>.
            </p>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              play('pop');
              setOpen((v) => !v);
            }}
            className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] text-sm px-5 py-3 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            {current ? `Outbid / Take Over · ${billboardPriceLabel}` : `Own Billboard · ${billboardPriceLabel}`}
          </button>
        </div>
      </div>

      {/* Inline Instant Takeover Checkout Drawer */}
      <AnimatePresence>
        {open && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={submitTakeover}
            className="mt-5 pt-5 border-t-2 border-dashed border-white/20 space-y-3 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs text-acid font-bold">
                ⚡ INSTANT 24H BILLBOARD TAKEOVER — {billboardPriceLabel} {sandboxMode ? '(SANDBOX MODE)' : ''}
              </p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close form" className="text-white/70 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@your_insta_or_name"
                maxLength={28}
                className="kb-input bg-[#18181f] text-white border-white/30 placeholder:text-white/45 font-mono"
              />
              <input
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Your chaotic shoutout (max 140 chars)..."
                maxLength={140}
                className="kb-input bg-[#18181f] text-white border-white/30 placeholder:text-white/45 sm:col-span-2"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Optional link (https://instagram.com/... or your site)"
                className="kb-input bg-[#18181f] text-white border-white/30 placeholder:text-white/45 flex-1 font-mono text-xs"
              />
              <button
                type="submit"
                disabled={submitting}
                className="kb-btn bg-coral text-white border-[#0f0f0f] text-sm px-6 whitespace-nowrap"
              >
                {submitting ? 'Hijacking...' : `Pay ${billboardPriceLabel} & Go Live Now →`}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
