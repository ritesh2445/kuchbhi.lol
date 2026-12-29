import type { SoundEffect } from './sound';

export type ChaosVisualMode = 'quake' | 'disco' | 'flip' | 'confetti';

export interface ChaosEffect {
  index: number;
  title: string;
  headline: string;
  visual: ChaosVisualMode;
  durationMs: number;
  sfx: SoundEffect;
  emojis: string[];
}

/**
 * Curated 4-effect Chaos Engine — punchy, playful, zero bloat.
 */
export const CHAOS_EFFECTS: ChaosEffect[] = [
  {
    index: 1,
    title: 'EARTHQUAKE',
    headline: 'RICHTER 8.4 CHAOS QUAKE — HOLD ONTO YOUR CHAI!',
    visual: 'quake',
    durationMs: 2600,
    sfx: 'explosion',
    emojis: ['🌋', '💥', '🫖', '⚡', '🪑'],
  },
  {
    index: 2,
    title: 'DISCO RAVE',
    headline: 'EMERGENCY 2AM DISCO RAVE ACTIVATED!',
    visual: 'disco',
    durationMs: 3600,
    sfx: 'reveal',
    emojis: ['🪩', '✨', '🔥', '🌈', '🎵'],
  },
  {
    index: 3,
    title: 'GRAVITY FLIP',
    headline: 'GRAVITY BROKE — EVERYTHING IS UPSIDE DOWN!',
    visual: 'flip',
    durationMs: 2800,
    sfx: 'whoosh',
    emojis: ['🙃', '🦑', '🛸', '🌀', '⚡'],
  },
  {
    index: 4,
    title: 'EMOJI STORM',
    headline: 'UNHINGED CONFETTI DROP — STAY AJEEB!',
    visual: 'confetti',
    durationMs: 2800,
    sfx: 'coin',
    emojis: ['🦑', '🥟', '🎉', '👑', '🔥', '💸'],
  },
];

export const TOTAL_CHAOS_EFFECTS = CHAOS_EFFECTS.length;

export function getChaosEffect(pressNumber: number): ChaosEffect {
  const safeIdx = Math.max(0, (pressNumber - 1) % CHAOS_EFFECTS.length);
  return CHAOS_EFFECTS[safeIdx]!;
}
