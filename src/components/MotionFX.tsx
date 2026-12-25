'use client';

import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { cn } from '@/lib/ids';

/**
 * 3D perspective spring-tilt card with dynamic holographic foil sheen.
 * Smooth on desktop pointers; automatically calm and zero-overflow on touchscreens.
 */
export function HoloTiltCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const [hovered, setHovered] = useState(false);

  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 260, damping: 22 });
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-7, 7]), { stiffness: 260, damping: 22 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mx.set(px - 0.5);
    my.set(py - 0.5);
    glareX.set(px * 100);
    glareY.set(py * 100);
  };

  const handleLeave = () => {
    setHovered(false);
    mx.set(0);
    my.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHovered(true);
      }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        perspective: 900,
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      className={cn('relative will-change-transform', className)}
    >
      {children}
      {/* Holographic foil shimmer layer */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-xl transition-opacity duration-200 mix-blend-overlay"
        style={{
          opacity: hovered ? 0.55 : 0,
          background:
            'linear-gradient(125deg, rgba(200,255,0,0.5) 0%, rgba(0,212,255,0.45) 35%, rgba(255,46,147,0.45) 68%, rgba(255,184,0,0.5) 100%)',
        }}
      />
    </motion.div>
  );
}

/**
 * Tactile spring-physics magnetic pull wrapper for high-impact CTAs.
 */
export function MagneticWrap({
  children,
  className,
  strength = 10,
}: {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 320, damping: 18 });
  const sy = useSpring(y, { stiffness: 320, damping: 18 });

  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy }}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse' || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        x.set(relX * strength * 2);
        y.set(relY * strength * 2);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className={cn('inline-block', className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * Kinetic chromatic-split glitch wordmark stamp.
 */
export function GlitchStamp({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <motion.span
      whileHover={{ scale: 1.05, rotate: -4 }}
      whileTap={{ scale: 0.96, rotate: 2 }}
      transition={{ type: 'spring', stiffness: 420, damping: 16 }}
      className={cn('kb-glitch-stamp relative inline-block select-none cursor-pointer', className)}
      data-text={text}
    >
      {text}
    </motion.span>
  );
}

/**
 * Grab-and-fling draggable zine stickers for desktop hero corkboard.
 * Hidden on mobile to keep small viewports clean and clutter-free.
 */
export function DraggableHeroStickers() {
  const stickers = [
    {
      label: '1 IN AN AJEEB 🦑',
      bg: 'bg-violet text-white',
      pos: 'top-2 right-[44%]',
      rot: -8,
    },
    {
      label: 'DRAG ME ✋',
      bg: 'bg-mango text-[#0f0f0f]',
      pos: 'bottom-6 right-[42%]',
      rot: 7,
    },
    {
      label: 'NO AI SLOP ⚡',
      bg: 'bg-sky text-[#0f0f0f]',
      pos: 'top-14 left-[48%]',
      rot: -5,
    },
  ];

  return (
    <div className="hidden xl:block pointer-events-none absolute inset-0 z-20" aria-hidden="true">
      {stickers.map((s) => (
        <motion.div
          key={s.label}
          drag
          dragSnapToOrigin
          dragElastic={0.45}
          whileHover={{ scale: 1.12, rotate: 0 }}
          whileDrag={{ scale: 1.18, cursor: 'grabbing' }}
          initial={{ opacity: 0, scale: 0.6, rotate: s.rot * 2 }}
          animate={{ opacity: 1, scale: 1, rotate: s.rot }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className={cn(
            'pointer-events-auto absolute px-3 py-1 rounded-full border-2 border-border shadow-sticker-sm font-mono font-black text-[11px] tracking-wider cursor-grab select-none',
            s.bg,
            s.pos
          )}
        >
          {s.label}
        </motion.div>
      ))}
    </div>
  );
}

/**
 * Animated SVG Ocean / Chaos Abyss Depth Gauge for Ajeeb Dive (Krillion-inspired).
 */
export function DepthAbyssGauge({
  depthMeters,
  tierLabel,
  tierEmoji,
  plunging,
}: {
  depthMeters: number;
  tierLabel: string;
  tierEmoji: string;
  plunging: boolean;
}) {
  // Clamp 0..5500m to 8%..88% vertical drop
  const pct = Math.min(88, Math.max(8, Math.round((depthMeters / 5400) * 80) + 8));

  const zones = [
    { label: '0m · SURFACE NORMIE', y: '8%' },
    { label: '1,200m · TWILIGHT', y: '28%' },
    { label: '2,600m · SPICY WEIRDO', y: '50%' },
    { label: '4,000m · ABYSS DIVER', y: '72%' },
    { label: '5,000m+ · ONE IN AN AJEEB', y: '88%' },
  ];

  return (
    <div className="relative h-72 sm:h-80 w-full rounded-2xl border-[2.5px] border-border overflow-hidden bg-gradient-to-b from-[#00D4FF] via-[#4338CA] via-60% to-[#09090D] shadow-sticker">
      {/* Animated rising bubbles */}
      {[14, 32, 54, 72, 86].map((left, idx) => (
        <motion.span
          key={idx}
          aria-hidden="true"
          className="absolute bottom-0 w-2.5 h-2.5 rounded-full bg-white/30 border border-white/50"
          style={{ left: `${left}%` }}
          animate={{ y: [-10, -310], opacity: [0, 0.75, 0] }}
          transition={{
            duration: 3.2 + idx * 0.65,
            repeat: Infinity,
            delay: idx * 0.5,
            ease: 'easeInOut',
          }}
        />
      ))}

      {/* Zone ruler markers */}
      {zones.map((z) => (
        <div
          key={z.label}
          style={{ top: z.y }}
          className="absolute inset-x-3 flex items-center gap-2 pointer-events-none"
        >
          <span className="h-[1px] flex-1 border-t border-dashed border-white/25" />
          <span className="font-mono text-[9px] sm:text-[10px] font-bold tracking-wider text-white/75 bg-black/35 px-1.5 py-0.5 rounded">
            {z.label}
          </span>
        </div>
      ))}

      {/* Plunging capsule */}
      <motion.div
        initial={{ top: '8%' }}
        animate={{ top: plunging ? '48%' : `${pct}%` }}
        transition={{ type: 'spring', stiffness: 120, damping: 14 }}
        className="absolute left-4 sm:left-6 -translate-y-1/2 flex items-center gap-2.5 z-10"
      >
        <div className="relative">
          {/* Sonar pulse ring */}
          <motion.span
            aria-hidden="true"
            animate={{ scale: [1, 1.85], opacity: [0.7, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute inset-0 rounded-2xl bg-acid"
          />
          <div className="relative w-12 h-12 rounded-2xl bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] shadow-sticker-sm flex items-center justify-center text-2xl">
            {plunging ? '🌀' : tierEmoji}
          </div>
        </div>
        <div className="bg-[#0f0f0f]/90 text-white border-2 border-acid rounded-xl px-3 py-1.5 shadow-lg">
          <p className="font-mono font-black text-base sm:text-lg leading-none text-acid">
            {plunging ? 'DIVING...' : `${depthMeters.toLocaleString()}m`}
          </p>
          <p className="font-mono text-[10px] font-bold tracking-wider uppercase text-white/85 mt-0.5">
            {plunging ? 'SCANNING CROWD' : tierLabel}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
