'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';
import {
  Megaphone,
  Crown,
  ExternalLink,
  Sparkles,
  X,
  Radio,
  Zap,
  ChevronLeft,
  ChevronRight,
  Upload,
  Video,
  Image as ImageIcon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { useCurrency } from './CurrencyProvider';
import { BILLBOARD_PRICES } from '@/lib/store';
import { formatTimeLeft } from '@/lib/format';
import { compressImageForUpload } from '@/lib/image-compress';

interface BillboardSlide {
  id: string;
  handle: string;
  message: string;
  linkUrl: string | null;
  mediaUrl?: string | null;
  mediaType?: 'none' | 'image' | 'video';
  expiresAt?: string;
  isPromo?: boolean;
  ctaLabel?: string;
  accentGradient?: string;
}

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    let vid = '';
    if (parsed.hostname.includes('youtu.be')) {
      vid = parsed.pathname.slice(1);
    } else if (parsed.hostname.includes('youtube.com')) {
      vid = parsed.searchParams.get('v') || parsed.pathname.split('/embed/')[1] || '';
    }
    if (!vid) return null;
    return `https://www.youtube.com/embed/${vid}?autoplay=1&mute=1&loop=1&playlist=${vid}&controls=0&modestbranding=1&rel=0`;
  } catch {
    return null;
  }
}

export function LiveBillboard() {
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const billboardPriceLabel = formatPrice(BILLBOARD_PRICES);

  const [shoutouts, setShoutouts] = useState<BillboardSlide[]>([]);
  const [sandboxMode, setSandboxMode] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);

  // Composer state
  const [open, setOpen] = useState(false);
  const [handle, setHandle] = useState('');
  const [message, setMessage] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Built-in showcase slides when fewer than 2 paid takeovers exist so carousel is always snappy & swipeable
  const houseSlides: BillboardSlide[] = [
    {
      id: 'house_hijack',
      handle: '@ajeeb.lol',
      message: 'Drop your 16:9 poster, brand ad, or looping video right here for 24 hours.',
      linkUrl: null,
      mediaType: 'none',
      isPromo: true,
      accentGradient:
        'radial-gradient(circle at 15% 20%, rgba(255,46,147,0.45), transparent 46%), radial-gradient(circle at 85% 80%, rgba(200,255,0,0.32), transparent 50%), linear-gradient(135deg, #0b0b12 0%, #170d2e 100%)',
    },
    {
      id: 'house_ask',
      handle: '@ajeeb_anon',
      message: 'Get your viral ajeeb.lol/ask link for Instagram Stories & TikTok bios — zero login.',
      linkUrl: '/ask',
      ctaLabel: 'Claim My Ask Link →',
      mediaType: 'none',
      isPromo: true,
      accentGradient:
        'radial-gradient(circle at 80% 20%, rgba(0,212,255,0.45), transparent 48%), radial-gradient(circle at 18% 82%, rgba(255,77,31,0.42), transparent 50%), linear-gradient(135deg, #0c101c 0%, #24091e 100%)',
    },
  ];

  const slides = shoutouts.length >= 2 ? shoutouts : [...shoutouts, ...houseSlides];
  const safeIdx = activeIdx % slides.length;
  const current = slides[safeIdx]!;

  const go = useCallback(
    (delta: number) => {
      setDirection(delta >= 0 ? 1 : -1);
      setActiveIdx((i) => (i + delta + slides.length) % slides.length);
    },
    [slides.length]
  );

  // Auto-advance every 6.5s unless paused or composer is open
  useEffect(() => {
    if (paused || open || slides.length <= 1) return;
    const id = setInterval(() => go(1), 6500);
    return () => clearInterval(id);
  }, [paused, open, slides.length, go]);

  const handleDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -45 || info.velocity.x < -300) {
      play('click');
      go(1);
    } else if (info.offset.x > 45 || info.velocity.x > 300) {
      play('click');
      go(-1);
    }
  };

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;
    setUploading(true);
    try {
      const file = await compressImageForUpload(rawFile);
      const signRes = await fetch('/api/uploads/sign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'tasks', mimeType: file.type, sizeBytes: file.size }),
      });
      const signJson = await signRes.json();
      if (!signJson.ok) {
        toast(signJson.error?.message || 'Sign in to upload a poster, or paste any image URL!', 'info');
        return;
      }

      let finalUrl = signJson.data.publicUrl as string;
      if (signJson.data.method === 'POST' && signJson.data.formFields) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(signJson.data.formFields as Record<string, string>)) {
          fd.append(k, v);
        }
        fd.append('file', file);
        const postRes = await fetch(signJson.data.uploadUrl, { method: 'POST', body: fd });
        if (!postRes.ok) {
          toast('Image upload failed.', 'error');
          return;
        }
        const uploaded = (await postRes.json()) as { url?: string; secure_url?: string };
        if (uploaded.url || uploaded.secure_url) finalUrl = (uploaded.url || uploaded.secure_url)!;
      } else {
        const putRes = await fetch(signJson.data.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!putRes.ok) {
          toast('Image upload failed.', 'error');
          return;
        }
      }

      setMediaType('image');
      setMediaUrl(finalUrl);
      play('pop');
      toast('16:9 Poster uploaded to ImageKit CDN! 🔥', 'success');
    } catch {
      toast('Upload error — you can also paste any direct image/video URL.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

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
          mediaUrl: mediaType !== 'none' ? mediaUrl.trim() : '',
          mediaType: mediaUrl.trim() ? mediaType : 'none',
          currency,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Could not hijack billboard.', 'error');
        return;
      }
      play('reveal');
      setShoutouts((prev) => [json.data as BillboardSlide, ...prev]);
      setActiveIdx(0);
      setHandle('');
      setMessage('');
      setLinkUrl('');
      setMediaUrl('');
      setOpen(false);
      toast(
        json.data.sandboxMode
          ? `16:9 Billboard hijacked for 24h (Sandbox ${billboardPriceLabel})! 👑`
          : 'Billboard order created!',
        'success'
      );
    } catch {
      toast('Network error submitting billboard takeover.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const ytEmbed = current.mediaType === 'video' && current.mediaUrl ? getYouTubeEmbedUrl(current.mediaUrl) : null;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative rounded-2xl border-[3px] border-[#0f0f0f] shadow-[6px_6px_0px_#ff2e93] overflow-hidden bg-[#09090d] text-[#faf6eb]"
    >
      {/* Top Neon Marquee Strip */}
      <div className="bg-acid text-[#0f0f0f] border-b-2 border-[#0f0f0f] py-1 overflow-hidden">
        <div className="flex whitespace-nowrap animate-marquee font-mono font-black text-[10px] sm:text-[11px] tracking-widest">
          {[...Array(6)].map((_, i) => (
            <span key={i} className="mx-4 inline-flex items-center gap-2">
              <Zap className="w-3 h-3 fill-current" />
              16:9 SWIPEABLE JUMBOTRON · POSTER · VIDEO AD · SHOUTOUT · 24H TAKEOVER ({billboardPriceLabel})
            </span>
          ))}
        </div>
      </div>

      {/* 16:9 Swipeable Cinema Stage */}
      <div className="relative w-full aspect-[16/9] max-h-[340px] sm:max-h-[380px] overflow-hidden bg-[#09090d]">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={current.id}
            custom={direction}
            initial={{ x: direction > 0 ? 120 : -120, opacity: 0.4, scale: 0.98 }}
            animate={{ x: 0, opacity: 1, scale: 1 }}
            exit={{ x: direction > 0 ? -120 : 120, opacity: 0.4, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.22}
            onDragEnd={handleDragEnd}
            className="absolute inset-0 cursor-grab active:cursor-grabbing select-none"
            style={
              !current.mediaUrl
                ? {
                    backgroundImage:
                      current.accentGradient ||
                      'radial-gradient(circle at 15% 20%, rgba(255,46,147,0.4), transparent 46%), radial-gradient(circle at 85% 80%, rgba(0,212,255,0.35), transparent 50%), linear-gradient(135deg, #0b0b12 0%, #170d2e 100%)',
                  }
                : undefined
            }
          >
            {/* Full-bleed 16:9 Poster Image */}
            {current.mediaType === 'image' && current.mediaUrl && (
              <img
                src={current.mediaUrl}
                alt={current.message}
                className="w-full h-full object-cover"
                draggable={false}
              />
            )}

            {/* Full-bleed 16:9 Video (Direct MP4/WebM or YouTube Embed) */}
            {current.mediaType === 'video' && current.mediaUrl && (
              ytEmbed ? (
                <iframe
                  src={ytEmbed}
                  title={current.message}
                  className="w-full h-full border-0 pointer-events-none"
                  allow="autoplay; encrypted-media"
                />
              ) : (
                <video
                  src={current.mediaUrl}
                  autoPlay
                  loop
                  muted={videoMuted}
                  playsInline
                  className="w-full h-full object-cover"
                />
              )
            )}

            {/* Subtle LED dot-matrix overlay + readability gradient scrim */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(200,255,0,0.12) 1px, transparent 1px), linear-gradient(180deg, rgba(9,9,13,0.35) 0%, rgba(9,9,13,0.18) 40%, rgba(9,9,13,0.88) 100%)',
                backgroundSize: '14px 14px, 100% 100%',
              }}
            />

            {/* Top Badges + Video Mute Toggle */}
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-coral text-white border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                  <Radio className="w-3 h-3 animate-pulse" /> ON AIR
                </span>
                {current.isPromo ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                    ⚡ 16:9 AD SLOT
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-mango text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-[10px] uppercase tracking-wider">
                    <Crown className="w-3 h-3" /> {current.handle}
                    {current.expiresAt ? ` · ${formatTimeLeft(current.expiresAt).label}` : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {current.mediaType === 'video' && current.mediaUrl && !ytEmbed && (
                  <button
                    type="button"
                    onClick={() => setVideoMuted((m) => !m)}
                    aria-label={videoMuted ? 'Unmute video' : 'Mute video'}
                    className="w-8 h-8 rounded-full bg-[#0f0f0f]/80 text-acid border border-acid flex items-center justify-center cursor-pointer"
                  >
                    {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    play('pop');
                    setOpen((v) => !v);
                  }}
                  className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] text-[11px] sm:text-xs px-3 py-1.5 whitespace-nowrap"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  {open ? 'Close' : `Put Your Ad · ${billboardPriceLabel}`}
                </button>
              </div>
            </div>

            {/* Bottom Headline + CTA Overlay */}
            <div className="absolute bottom-9 sm:bottom-10 left-4 right-4 sm:left-6 sm:right-6 z-20 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="min-w-0 max-w-2xl">
                <p className="font-display font-black text-lg sm:text-3xl md:text-4xl leading-tight text-white drop-shadow-[2px_2px_0px_#ff2e93] line-clamp-2">
                  {current.message}
                </p>
              </div>

              {current.linkUrl && (
                current.linkUrl.startsWith('/') ? (
                  <Link
                    href={current.linkUrl}
                    className="kb-btn bg-berry text-white border-[#0f0f0f] text-xs px-4 py-2 shrink-0 w-fit"
                  >
                    {current.ctaLabel || 'Open →'}
                  </Link>
                ) : (
                  <a
                    href={current.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="kb-btn bg-acid text-[#0f0f0f] border-[#0f0f0f] text-xs px-4 py-2 shrink-0 w-fit"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Visit Link
                  </a>
                )
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Swipe Prev / Next Controls + Slide Indicator Pills */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => {
                play('click');
                go(-1);
              }}
              aria-label="Previous slide"
              className="hidden sm:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-[#0f0f0f]/80 hover:bg-[#0f0f0f] text-acid border-2 border-acid items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                play('click');
                go(1);
              }}
              aria-label="Next slide"
              className="hidden sm:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-[#0f0f0f]/80 hover:bg-[#0f0f0f] text-acid border-2 border-acid items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="absolute bottom-2.5 inset-x-0 z-30 flex items-center justify-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    play('click');
                    setDirection(idx > safeIdx ? 1 : -1);
                    setActiveIdx(idx);
                  }}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeIdx ? 'w-7 bg-acid' : 'w-2 bg-white/40 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 16:9 Poster / Video / Shoutout Takeover Composer */}
      <AnimatePresence>
        {open && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={submitTakeover}
            className="p-5 bg-[#121218] border-t-2 border-dashed border-white/20 space-y-3.5 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-black text-acid flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> LAUNCH 16:9 BILLBOARD AD ({billboardPriceLabel} · 24H)
              </span>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-white/70 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Media Mode Selector */}
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'image', label: '16:9 Poster Image', icon: ImageIcon },
                  { id: 'video', label: '16:9 Video / YouTube', icon: Video },
                  { id: 'none', label: 'Neon Text Only', icon: Sparkles },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMediaType(m.id)}
                    className={`kb-pill cursor-pointer py-1.5 px-3 ${
                      mediaType === m.id ? 'bg-acid text-[#0f0f0f]' : 'bg-white/10 text-white border-white/20'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {m.label}
                  </button>
                );
              })}
            </div>

            {mediaType === 'image' && (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label className="kb-btn bg-sky text-[#0f0f0f] border-[#0f0f0f] text-xs py-2 px-3.5 shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Uploading...' : 'Upload 16:9 Poster'}
                  <input type="file" accept="image/*" className="hidden" onChange={handlePosterUpload} disabled={uploading} />
                </label>
                <input
                  type="url"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="Or paste any 16:9 image URL (https://...)"
                  className="flex-1 kb-input bg-white text-[#0f0f0f] font-mono text-xs"
                />
              </div>
            )}

            {mediaType === 'video' && (
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="Paste direct 16:9 .mp4 / .webm URL or YouTube link (https://...)"
                className="kb-input bg-white text-[#0f0f0f] font-mono text-xs"
              />
            )}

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
                placeholder="Punchy headline / ad tagline (max 140 chars)..."
                className="sm:col-span-8 kb-input bg-white text-[#0f0f0f] font-display font-bold text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="Optional clickable CTA link (https://...)"
                className="flex-1 kb-input bg-white text-[#0f0f0f] font-mono text-xs"
              />
              <button
                type="submit"
                disabled={submitting || uploading}
                className="kb-btn bg-berry text-white border-[#0f0f0f] text-sm px-6 py-2.5 shrink-0"
              >
                {submitting ? 'Launching...' : `Launch 24h Ad (${billboardPriceLabel}) →`}
              </button>
            </div>
            <p className="font-mono text-[10px] text-white/60">
              {sandboxMode ? 'Instant Sandbox Preview active — your 16:9 poster/video goes live immediately.' : 'Instant 24h global placement.'}
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
