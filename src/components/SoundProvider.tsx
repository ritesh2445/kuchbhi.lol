'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSoundMuted, playSound, setSoundMuted, type SoundEffect } from '@/lib/sound';

interface SoundCtx {
  muted: boolean;
  toggleMute: () => void;
  play: (sfx: SoundEffect) => void;
}

const SoundContext = createContext<SoundCtx>({
  muted: false,
  toggleMute: () => {},
  play: () => {},
});

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  // Global delegated tactile click SFX on buttons, pills, and links styled with .kb-btn
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (isSoundMuted()) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const el = target.closest('.kb-btn, [data-sfx]');
      if (!el) return;
      if ((el as HTMLButtonElement).disabled) return;
      const custom = el.getAttribute('data-sfx') as SoundEffect | null;
      playSound(custom || 'click', false);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      if (!next) playSound('pop', false);
      return next;
    });
  }, []);

  const play = useCallback(
    (sfx: SoundEffect) => {
      playSound(sfx, muted);
    },
    [muted]
  );

  return (
    <SoundContext.Provider value={{ muted, toggleMute, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  return useContext(SoundContext);
}
