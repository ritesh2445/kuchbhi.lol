'use client';

import React from 'react';
import { motion } from 'framer-motion';

export function AjeebLogo({ compact = false }: { compact?: boolean }) {
  return (
    <motion.div
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      className="inline-flex items-center gap-2 select-none group"
    >
      {/* Crisp geometric wide-eyed bolt badge */}
      <span
        className={`relative inline-flex items-center justify-center rounded-xl bg-[#0f0f0f] border-2 border-acid shadow-[3px_3px_0px_#C8FF00] -rotate-3 group-hover:rotate-3 transition-transform shrink-0 ${
          compact ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
        }`}
      >
        <svg viewBox="0 0 40 40" className="w-full h-full p-1" aria-hidden="true">
          {/* Bold stylized lightning-A / wide-eyed chaos mark */}
          <path
            d="M20 4 L34 33 L26.5 33 L23.5 26.5 L16.5 26.5 L13.5 33 L6 33 Z"
            fill="#C8FF00"
          />
          <circle cx="17.2" cy="18.5" r="3" fill="#0F0F0F" />
          <circle cx="22.8" cy="18.5" r="3" fill="#0F0F0F" />
          <circle cx="17.8" cy="18.2" r="1.2" fill="#FFFFFF" />
          <circle cx="23.4" cy="18.2" r="1.2" fill="#FF2E93" />
        </svg>
      </span>

      {/* Bold Bungee streetwear logotype — razor-sharp in both light & dark modes */}
      <span className="inline-flex items-center gap-1 leading-none">
        <span
          className={`font-logo tracking-wide text-ink ${
            compact ? 'text-lg' : 'text-xl sm:text-2xl'
          }`}
          style={{
            textShadow: '2px 2px 0px #FF2E93',
          }}
        >
          AJEEB
        </span>
        <span className="px-1.5 py-0.5 rounded-md bg-acid text-[#0f0f0f] border-2 border-[#0f0f0f] font-mono font-black text-[9px] sm:text-[10px] uppercase tracking-wider leading-none">
          .LOL
        </span>
      </span>
    </motion.div>
  );
}
