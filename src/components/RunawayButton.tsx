'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useSound } from './SoundProvider';

const TAUNTS = [
  'Make Site Normal',
  'Nice try 😈',
  'Normal is banned!',
  'Too slow!',
  'Stay ajeeb 👀',
  'Nope! 🏃‍♂️💨',
  'Give up lol',
];

/**
 * Cheeky "Make Site Normal" button that literally dodges your cursor/tap.
 * Built to delight users and beg to be screen-recorded.
 */
export function RunawayNormalButton() {
  const { play } = useSound();
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [idx, setIdx] = useState(0);

  const dodge = () => {
    play('pop');
    const nextX = (Math.random() > 0.5 ? 1 : -1) * (45 + Math.random() * 85);
    const nextY = (Math.random() > 0.5 ? 1 : -1) * (25 + Math.random() * 55);
    setPos({ x: nextX, y: nextY });
    setIdx((i) => (i + 1) % TAUNTS.length);
  };

  return (
    <motion.button
      type="button"
      animate={{ x: pos.x, y: pos.y }}
      transition={{ type: 'spring', stiffness: 450, damping: 18 }}
      onMouseEnter={dodge}
      onClick={dodge}
      className="kb-btn bg-surface-2 text-muted text-xs sm:text-sm px-3.5 py-2 border-dashed hover:text-ink whitespace-nowrap"
    >
      {TAUNTS[idx]}
    </motion.button>
  );
}
