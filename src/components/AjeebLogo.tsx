'use client';

import React from 'react';
import { motion } from 'framer-motion';

export function AjeebLogo({ compact = false }: { compact?: boolean }) {
  return (
    <motion.div
      whileHover={{ scale: 1.05, rotate: -1.5 }}
      whileTap={{ scale: 0.94 }}
      className="inline-flex items-center gap-2 select-none group"
    >
      {/* Bespoke animated zine mascot emblem (wide-eyed chaos squid stamp) */}
      <span
        className={`relative inline-flex items-center justify-center rounded-xl bg-acid border-[2.5px] border-[#0f0f0f] shadow-[3px_3px_0px_#ff2e93] -rotate-6 group-hover:rotate-6 transition-transform shrink-0 overflow-hidden ${
          compact ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
        }`}
      >
        <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
          {/* Halftone corner accent */}
          <circle cx="34" cy="6" r="6" fill="#FF4D1F" />
          {/* Squiggly chaotic creature silhouette */}
          <path
            d="M9 22 C9 12, 31 12, 31 22 L31 32 L26 28 L22 33 L18 28 L14 33 L9 28 Z"
            fill="#0F0F0F"
          />
          {/* Mismatched unhinged eyes */}
          <circle cx="15.5" cy="20" r="3.8" fill="#FFFFFF" />
          <circle cx="24.5" cy="19.5" r="3.1" fill="#FFFFFF" />
          <circle cx="16.3" cy="20.2" r="1.7" fill="#0F0F0F" />
          <circle cx="23.9" cy="19.8" r="1.4" fill="#FF2E93" />
          {/* Zigzag smirk */}
          <path
            d="M15 25.5 L18 24 L20.5 26 L23 24 L25.5 25.5"
            fill="none"
            stroke="#C8FF00"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {/* Kinetic street-zine wordmark */}
      <span className="inline-flex items-baseline leading-none">
        <span
          className={`font-display font-black tracking-[-0.06em] relative inline-flex items-center ${
            compact ? 'text-xl' : 'text-xl sm:text-2xl'
          }`}
        >
          <span className="inline-block -rotate-3 text-ink drop-shadow-[2px_2px_0px_#C8FF00]">A</span>
          <span className="inline-block rotate-2 text-ink">j</span>
          <span className="inline-block -rotate-2 text-coral drop-shadow-[1.5px_1.5px_0px_#0f0f0f]">e</span>
          <span className="inline-block rotate-3 text-ink">e</span>
          <span className="inline-block -rotate-3 text-ink drop-shadow-[2px_2px_0px_#00D4FF]">b</span>
        </span>
        <span className="ml-1 px-1.5 py-0.5 rounded-md bg-[#0f0f0f] text-acid border border-border font-mono font-black text-[9px] sm:text-[10px] uppercase tracking-wider rotate-3 group-hover:-rotate-3 transition-transform">
          .lol
        </span>
      </span>
    </motion.div>
  );
}
