'use client';

export type SoundEffect =
  | 'pop'
  | 'click'
  | 'tick'
  | 'reveal'
  | 'stamp'
  | 'coin'
  | 'whoosh'
  | 'error'
  | 'bomb_tick'
  | 'bomb_pass'
  | 'explosion';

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
  pop: 16,
  click: 10,
  tick: 8,
  stamp: [30, 18, 16],
  coin: [18, 28, 24],
  reveal: [22, 26, 26, 22, 48],
  whoosh: [14, 14, 20],
  error: [45, 35, 65],
  bomb_tick: [18, 20, 12],
  bomb_pass: [24, 18, 32],
  explosion: [140, 40, 200, 35, 280],
};

/**
 * Triggers mobile haptic feedback via the Vibration API when supported.
 * Fires even if audio is muted so tactile feedback always works on phones.
 */
export function triggerHaptic(sfx: SoundEffect, customPattern?: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(customPattern ?? HAPTIC_PATTERNS[sfx]);
  } catch {
    // ignore unsupported vibration errors
  }
}

function noiseBurst(ctx: AudioContext, duration: number, gain: number, lowpassHz = 900, delay = 0) {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frameCount, 1.4);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(lowpassHz, ctx.currentTime + delay);
  filter.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + delay + duration);

  const vol = ctx.createGain();
  vol.gain.setValueAtTime(gain, ctx.currentTime + delay);
  vol.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);

  src.connect(filter);
  filter.connect(vol);
  vol.connect(ctx.destination);
  src.start(ctx.currentTime + delay);
  src.stop(ctx.currentTime + delay + duration + 0.02);
}

/**
 * Zero-dependency Web Audio API sound + haptic synthesizer for Ajeeb.lol.
 * Gives every tap, spin, reveal, bomb fuse, and explosion tactile arcade feedback without loading MP3s.
 */
export function playSound(sfx: SoundEffect, forceMuted?: boolean): void {
  triggerHaptic(sfx);
  if (forceMuted ?? isSoundMuted()) return;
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
    case 'bomb_tick':
      tone(ctx, { type: 'sawtooth', freqStart: 1050, freqEnd: 680, duration: 0.055, gain: 0.11 });
      tone(ctx, { type: 'square', freqStart: 1520, freqEnd: 980, duration: 0.035, gain: 0.05, delay: 0.025 });
      break;
    case 'bomb_pass':
      tone(ctx, { type: 'triangle', freqStart: 320, freqEnd: 880, duration: 0.09, gain: 0.14 });
      tone(ctx, { type: 'sine', freqStart: 780, freqEnd: 1240, duration: 0.08, gain: 0.1, delay: 0.045 });
      break;
    case 'explosion':
      // Heavy sub-bass drop + filtered white-noise blast + shockwave crackle
      tone(ctx, { type: 'sine', freqStart: 145, freqEnd: 24, duration: 0.65, gain: 0.34 });
      tone(ctx, { type: 'sawtooth', freqStart: 95, freqEnd: 20, duration: 0.55, gain: 0.18, delay: 0.02 });
      noiseBurst(ctx, 0.72, 0.32, 1600, 0);
      noiseBurst(ctx, 0.45, 0.2, 620, 0.12);
      break;
  }
}
