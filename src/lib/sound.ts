'use client';

export type SoundEffect =
  | 'pop'
  | 'click'
  | 'tick'
  | 'reveal'
  | 'stamp'
  | 'coin'
  | 'whoosh'
  | 'error';

const MUTE_KEY = 'kb_sfx_muted';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function tone(
  ctx: AudioContext,
  opts: {
    type?: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    duration: number;
    gain: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration);
  }
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(opts.gain, now + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + opts.duration + 0.02);
}

const HAPTIC_PATTERNS: Record<SoundEffect, number | number[]> = {
  pop: 12,
  click: 8,
  tick: 6,
  stamp: [28, 18, 14],
  coin: [15, 30, 22],
  reveal: [18, 28, 22, 24, 38],
  whoosh: [10, 12, 16],
  error: [40, 35, 55],
};

/**
 * Triggers mobile haptic feedback via the Vibration API when supported.
 * Silently no-ops on desktop or browsers without vibration support.
 */
export function triggerHaptic(sfx: SoundEffect, forceMuted?: boolean): void {
  if (forceMuted ?? isSoundMuted()) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[sfx]);
  } catch {
    // ignore unsupported vibration errors
  }
}

/**
 * Zero-dependency Web Audio API sound + haptic synthesizer for KuchBhi.lol.
 * Gives every tap, spin, reveal, and save a tactile, arcade-like pop without loading MP3s.
 */
export function playSound(sfx: SoundEffect, forceMuted?: boolean): void {
  if (forceMuted ?? isSoundMuted()) return;
  triggerHaptic(sfx, false);
  const ctx = getCtx();
  if (!ctx) return;

  switch (sfx) {
    case 'pop':
      tone(ctx, { type: 'sine', freqStart: 360, freqEnd: 740, duration: 0.085, gain: 0.14 });
      break;
    case 'click':
      tone(ctx, { type: 'triangle', freqStart: 620, freqEnd: 240, duration: 0.045, gain: 0.09 });
      break;
    case 'tick':
      tone(ctx, { type: 'square', freqStart: 880 + Math.random() * 180, freqEnd: 420, duration: 0.032, gain: 0.045 });
      break;
    case 'stamp':
      tone(ctx, { type: 'triangle', freqStart: 190, freqEnd: 65, duration: 0.11, gain: 0.18 });
      tone(ctx, { type: 'sine', freqStart: 520, freqEnd: 880, duration: 0.07, gain: 0.07, delay: 0.02 });
      break;
    case 'coin':
      tone(ctx, { type: 'sine', freqStart: 988, duration: 0.075, gain: 0.1 });
      tone(ctx, { type: 'sine', freqStart: 1319, duration: 0.18, gain: 0.12, delay: 0.065 });
      break;
    case 'reveal':
      tone(ctx, { type: 'triangle', freqStart: 392, duration: 0.11, gain: 0.1 });
      tone(ctx, { type: 'triangle', freqStart: 523.25, duration: 0.12, gain: 0.11, delay: 0.06 });
      tone(ctx, { type: 'triangle', freqStart: 659.25, duration: 0.14, gain: 0.11, delay: 0.12 });
      tone(ctx, { type: 'sine', freqStart: 1046.5, duration: 0.28, gain: 0.12, delay: 0.18 });
      break;
    case 'whoosh':
      tone(ctx, { type: 'sine', freqStart: 220, freqEnd: 640, duration: 0.14, gain: 0.07 });
      tone(ctx, { type: 'triangle', freqStart: 640, freqEnd: 320, duration: 0.12, gain: 0.05, delay: 0.07 });
      break;
    case 'error':
      tone(ctx, { type: 'sawtooth', freqStart: 210, freqEnd: 150, duration: 0.09, gain: 0.06 });
      tone(ctx, { type: 'sawtooth', freqStart: 170, freqEnd: 115, duration: 0.12, gain: 0.06, delay: 0.09 });
      break;
  }
}
