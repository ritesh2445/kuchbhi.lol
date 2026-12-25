'use client';

import React from 'react';
import { motion, useScroll, useSpring } from 'framer-motion';

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="fixed top-16 left-0 right-0 h-[3px] origin-left z-50 pointer-events-none bg-gradient-to-r from-acid via-coral to-violet"
      style={{ scaleX }}
    />
  );
}
