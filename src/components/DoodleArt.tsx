'use client';

import React from 'react';
import { motion } from 'framer-motion';

/**
 * Bespoke animated zine-doodle artworks (zero stock images!).
 * Hand-drawn ink strokes + neon fills + lively Framer Motion physics.
 */
export function DoodleSquid({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 140 140"
      fill="none"
      className={className}
      animate={{ y: [0, -7, 0], rotate: [-3, 3, -3] }}
      transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      {/* Tentacles */}
      <motion.path
        d="M36 86 C26 106, 20 120, 30 130"
        stroke="#0F0F0F"
        strokeWidth="6"
        strokeLinecap="round"
        animate={{ d: ['M36 86 C26 106, 20 120, 30 130', 'M36 86 C18 106, 28 122, 22 132', 'M36 86 C26 106, 20 120, 30 130'] }}
        transition={{ duration: 2.2, repeat: Infinity }}
      />
      <motion.path
        d="M58 92 C52 114, 62 124, 52 134"
        stroke="#0F0F0F"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <motion.path
        d="M82 92 C88 114, 78 124, 90 134"
        stroke="#0F0F0F"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <motion.path
        d="M104 86 C116 106, 120 118, 108 130"
        stroke="#0F0F0F"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Head */}
      <path
        d="M70 14 C36 14, 24 44, 30 78 C34 94, 106 94, 110 78 C116 44, 104 14, 70 14 Z"
        fill="#8B5CF6"
        stroke="#0F0F0F"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* Crown lightning */}
      <path d="M64 16 L72 4 L78 18" stroke="#C8FF00" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Googly doodle eyes */}
      <circle cx="54" cy="58" r="13" fill="#FFFDF7" stroke="#0F0F0F" strokeWidth="4" />
      <circle cx="86" cy="56" r="15" fill="#FFFDF7" stroke="#0F0F0F" strokeWidth="4" />
      <motion.circle
        cx="56"
        cy="58"
        r="5"
        fill="#0F0F0F"
        animate={{ cx: [54, 58, 54] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      />
      <motion.circle
        cx="84"
        cy="56"
        r="6"
        fill="#FF2E93"
        animate={{ cx: [82, 88, 82] }}
        transition={{ duration: 2.4, repeat: Infinity }}
      />
      {/* Chaotic grin */}
      <path d="M52 78 Q70 89 88 76" stroke="#C8FF00" strokeWidth="4.5" strokeLinecap="round" />
    </motion.svg>
  );
}

export function DoodleChaiUFO({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 160 140"
      fill="none"
      className={className}
      animate={{ y: [0, -9, 0], rotate: [-4, 4, -4] }}
      transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      {/* Abduction tractor beam */}
      <motion.polygon
        points="58,68 102,68 128,132 32,132"
        fill="#C8FF00"
        animate={{ opacity: [0.22, 0.55, 0.22] }}
        transition={{ duration: 1.8, repeat: Infinity }}
      />
      {/* Floating samosa being abducted */}
      <motion.g
        animate={{ y: [6, -12, 6], rotate: [-12, 12, -12] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '80px', originY: '108px' }}
      >
        <polygon points="80,92 98,120 62,120" fill="#FFB800" stroke="#0F0F0F" strokeWidth="4" strokeLinejoin="round" />
        <circle cx="76" cy="110" r="2" fill="#0F0F0F" />
        <circle cx="84" cy="110" r="2" fill="#0F0F0F" />
      </motion.g>
      {/* UFO glass dome */}
      <path d="M50 54 C50 28, 110 28, 110 54" fill="#00D4FF" stroke="#0F0F0F" strokeWidth="4.5" />
      {/* Saucer body */}
      <ellipse cx="80" cy="56" rx="54" ry="16" fill="#FF4D1F" stroke="#0F0F0F" strokeWidth="4.5" />
      {/* Blinking lights */}
      <circle cx="48" cy="56" r="4.5" fill="#C8FF00" stroke="#0F0F0F" strokeWidth="2.5" />
      <circle cx="80" cy="60" r="4.5" fill="#FF2E93" stroke="#0F0F0F" strokeWidth="2.5" />
      <circle cx="112" cy="56" r="4.5" fill="#C8FF00" stroke="#0F0F0F" strokeWidth="2.5" />
    </motion.svg>
  );
}

export function DoodlePigeonCEO({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 140 140"
      fill="none"
      className={className}
      whileHover={{ scale: 1.12, rotate: -8 }}
      animate={{ rotate: [-2, 3, -2] }}
      transition={{ duration: 3, repeat: Infinity }}
      aria-hidden="true"
    >
      {/* Pigeon body */}
      <path
        d="M34 94 C26 62, 46 28, 72 32 C94 35, 102 58, 116 74 C102 98, 66 112, 34 94 Z"
        fill="#00D4FF"
        stroke="#0F0F0F"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* Wing */}
      <path d="M46 72 C64 62, 86 70, 90 88 C70 94, 52 88, 46 72 Z" fill="#C8FF00" stroke="#0F0F0F" strokeWidth="4" />
      {/* Cool sunglasses */}
      <rect x="46" y="42" width="18" height="11" rx="2" fill="#0F0F0F" />
      <rect x="68" y="42" width="18" height="11" rx="2" fill="#0F0F0F" />
      <line x1="64" y1="46" x2="68" y2="46" stroke="#0F0F0F" strokeWidth="4" />
      <line x1="50" y1="45" x2="56" y2="45" stroke="#FF2E93" strokeWidth="2.5" />
      <line x1="72" y1="45" x2="78" y2="45" stroke="#C8FF00" strokeWidth="2.5" />
      {/* Beak holding cash */}
      <polygon points="88,52 104,56 88,62" fill="#FFB800" stroke="#0F0F0F" strokeWidth="3.5" strokeLinejoin="round" />
      <rect x="96" y="52" width="28" height="16" rx="3" fill="#C8FF00" stroke="#0F0F0F" strokeWidth="3.5" transform="rotate(14 96 52)" />
      {/* Tiny feet */}
      <path d="M56 106 L52 124 M68 106 L72 124" stroke="#FF4D1F" strokeWidth="5" strokeLinecap="round" />
    </motion.svg>
  );
}

export function DoodleMeltingSmiley({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <motion.svg
      viewBox="0 0 120 130"
      fill="none"
      className={className}
      animate={{ scaleY: [1, 1.05, 1], rotate: [-4, 4, -4] }}
      transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
      aria-hidden="true"
    >
      <path
        d="M60 12 C88 12, 108 32, 108 60 C108 78, 100 90, 96 104 C93 114, 84 112, 84 98 C84 92, 74 96, 72 114 C70 124, 58 122, 58 104 C58 96, 46 94, 44 108 C42 118, 30 114, 30 98 C20 88, 12 76, 12 60 C12 32, 32 12, 60 12 Z"
        fill="#C8FF00"
        stroke="#0F0F0F"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      {/* Spiral / X eyes */}
      <path d="M36 44 L48 56 M48 44 L36 56" stroke="#0F0F0F" strokeWidth="5" strokeLinecap="round" />
      <circle cx="78" cy="50" r="8" fill="#FF2E93" stroke="#0F0F0F" strokeWidth="4" />
      {/* Wavy drip smile */}
      <path d="M34 72 Q48 88 60 76 Q74 88 88 70" stroke="#0F0F0F" strokeWidth="5" strokeLinecap="round" fill="none" />
    </motion.svg>
  );
}
