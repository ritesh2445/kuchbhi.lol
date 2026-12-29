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
let masterBus: GainNode | null = null;
let saturatorCurve: Float32Array<ArrayBuffer> | null = null;

function makeSoftClipCurve(amount = 28): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

function getAudioBus(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
    // Master Gen-Z Bass Bus: +7dB sub-bass lowshelf -> soft limiter compressor -> destination
    const bassShelf = audioCtx.createBiquadFilter();
    bassShelf.type = 'lowshelf';
    bassShelf.frequency.value = 115;
    bassShelf.gain.value = 7.5;

    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.003;
    comp.release.value = 0.14;

    const gain = audioCtx.createGain();
    gain.gain.value = 0.92;

    gain.connect(bassShelf);
    bassShelf.connect(comp);
    comp.connect(audioCtx.destination);
    masterBus = gain;
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return { ctx: audioCtx, out: masterBus! };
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

/**
 * Heavy saturated 808 sub-bass kick / Vine-boom synthesizer.
 */
function sub808(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    freqStart: number;
    freqEnd: number;
    duration: number;
    gain: number;
    drive?: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(opts.freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + opts.duration * 0.45);

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(opts.gain, now + 0.006);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  if (opts.drive && opts.drive > 0) {
    const shaper = ctx.createWaveShaper();
    if (!saturatorCurve) saturatorCurve = makeSoftClipCurve(34);
    shaper.curve = saturatorCurve;
    shaper.oversample = '2x';
    osc.connect(shaper);
    shaper.connect(vol);
  } else {
    osc.connect(vol);
  }

  vol.connect(out);
  osc.start(now);
  osc.stop(now + opts.duration + 0.03);
}

/**
 * Hyperpop FM glassy pluck / synth tone.
 */
function fmPluck(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    carrierHz: number;
    carrierEndHz?: number;
    modRatio: number;
    modDepth: number;
    duration: number;
    gain: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const vol = ctx.createGain();

  carrier.type = 'sine';
  carrier.frequency.setValueAtTime(opts.carrierHz, now);
  if (opts.carrierEndHz) {
    carrier.frequency.exponentialRampToValueAtTime(Math.max(25, opts.carrierEndHz), now + opts.duration);
  }

  mod.type = 'triangle';
  mod.frequency.setValueAtTime(opts.carrierHz * opts.modRatio, now);
  modGain.gain.setValueAtTime(opts.modDepth, now);
  modGain.gain.exponentialRampToValueAtTime(1, now + opts.duration * 0.7);

  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.linearRampToValueAtTime(opts.gain, now + 0.005);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(vol);
  vol.connect(out);

  mod.start(now);
  carrier.start(now);
  mod.stop(now + opts.duration + 0.02);
  carrier.stop(now + opts.duration + 0.02);
}

/**
 * Filtered noise burst for trap hi-hats, mechanical thocks, and bass-boosted explosions.
 */
function noiseHit(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    duration: number;
    gain: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.max(1, Math.floor(sampleRate * opts.duration));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / frameCount, 1.35);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.value = opts.q ?? 1.2;
  filter.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + opts.duration);
  }

  const vol = ctx.createGain();
  vol.gain.setValueAtTime(opts.gain, now);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(vol);
  vol.connect(out);
  src.start(now);
  src.stop(now + opts.duration + 0.02);
}

/**
 * Choreographed multi-pulse haptic rhythms (not basic single buzzes).
 * Fires even when audio is muted so tactile feedback always feels alive on phones.
 */
const HAPTIC_PATTERNS: Record<SoundEffect, number | number[]> = {
  click: [10, 12, 6],
  pop: [14, 16, 22],
  tick: [8, 10, 6],
  stamp: [48, 22, 95], // Vine-boom chest double-thump
  coin: [16, 20, 24, 18, 36], // Trap cash-register triple-tap
  reveal: [18, 24, 28, 20, 44, 16, 95], // Escalating crescendo drop
  whoosh: [12, 10, 18, 10, 26], // Rising swell
  error: [55, 25, 45, 25, 70], // Gritty tape-stop stutter
  bomb_tick: [30, 42, 52], // Realistic lub-dub heartbeat
  bomb_pass: [18, 14, 42, 12, 24], // Snappy whip-pass
  explosion: [180, 35, 260, 30, 140, 25, 85, 20, 45], // Shockwave aftershock rumble
};

export function triggerHaptic(sfx: SoundEffect, customPattern?: number | number[]): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(customPattern ?? HAPTIC_PATTERNS[sfx]);
  } catch {
    // ignore unsupported vibration errors
  }
}

/**
 * Custom Gen-Z 808 Sub-Bass + Hyperpop FM Sound & Choreographed Haptic Engine.
 */
export function playSound(sfx: SoundEffect, forceMuted?: boolean): void {
  triggerHaptic(sfx);
  if (forceMuted ?? isSoundMuted()) return;
  const bus = getAudioBus();
  if (!bus) return;
  const { ctx, out } = bus;

  switch (sfx) {
    case 'click':
      // Custom mechanical keyboard thock + tight 808 rim tap
      sub808(ctx, out, { freqStart: 190, freqEnd: 58, duration: 0.065, gain: 0.22 });
      noiseHit(ctx, out, { duration: 0.025, gain: 0.09, filterType: 'bandpass', freqStart: 2200, q: 2.5 });
      break;

    case 'pop':
      // Warm 808 bubble-bass pop + glassy hyperpop overtone
      sub808(ctx, out, { freqStart: 110, freqEnd: 62, duration: 0.11, gain: 0.25, drive: 1 });
      fmPluck(ctx, out, { carrierHz: 420, carrierEndHz: 780, modRatio: 2.5, modDepth: 140, duration: 0.095, gain: 0.13 });
      break;

    case 'tick':
      // Crisp trap closed hi-hat tick
      noiseHit(ctx, out, { duration: 0.032, gain: 0.085, filterType: 'highpass', freqStart: 6800, q: 1.5 });
      break;

    case 'stamp':
      // Iconic Gen-Z Vine Boom / saturated 808 sub drop
      sub808(ctx, out, { freqStart: 145, freqEnd: 34, duration: 0.44, gain: 0.42, drive: 1 });
      noiseHit(ctx, out, { duration: 0.06, gain: 0.14, filterType: 'lowpass', freqStart: 1200, freqEnd: 180 });
      break;

    case 'coin':
      // Punchy 808 hit + shimmering hyperpop metallic chime + hi-hat sizzle
      sub808(ctx, out, { freqStart: 140, freqEnd: 48, duration: 0.16, gain: 0.28, drive: 1 });
      fmPluck(ctx, out, { carrierHz: 880, modRatio: 3, modDepth: 220, duration: 0.11, gain: 0.11 });
      fmPluck(ctx, out, { carrierHz: 1318.5, modRatio: 2, modDepth: 160, duration: 0.2, gain: 0.12, delay: 0.06 });
      noiseHit(ctx, out, { duration: 0.05, gain: 0.06, filterType: 'highpass', freqStart: 7500, delay: 0.05 });
      break;

    case 'reveal':
      // Heavy 808 drop + euphoric hyperpop major-9th FM chord arpeggio
      sub808(ctx, out, { freqStart: 155, freqEnd: 38, duration: 0.52, gain: 0.38, drive: 1 });
      fmPluck(ctx, out, { carrierHz: 440, modRatio: 2, modDepth: 180, duration: 0.18, gain: 0.1 });
      fmPluck(ctx, out, { carrierHz: 554.37, modRatio: 2, modDepth: 150, duration: 0.2, gain: 0.1, delay: 0.055 });
      fmPluck(ctx, out, { carrierHz: 659.25, modRatio: 2, modDepth: 140, duration: 0.22, gain: 0.1, delay: 0.11 });
      fmPluck(ctx, out, { carrierHz: 987.77, modRatio: 1.5, modDepth: 120, duration: 0.32, gain: 0.11, delay: 0.165 });
      break;

    case 'whoosh':
      // Resonant filter bass-sweep riser
      noiseHit(ctx, out, { duration: 0.2, gain: 0.16, filterType: 'bandpass', freqStart: 300, freqEnd: 2800, q: 2.2 });
      sub808(ctx, out, { freqStart: 65, freqEnd: 140, duration: 0.16, gain: 0.18 });
      break;

    case 'error':
      // Gritty vinyl tape-stop pitch drop + muffled sub thud
      sub808(ctx, out, { freqStart: 130, freqEnd: 32, duration: 0.22, gain: 0.28, drive: 1 });
      fmPluck(ctx, out, { carrierHz: 240, carrierEndHz: 75, modRatio: 1.4, modDepth: 190, duration: 0.2, gain: 0.12 });
      break;

    case 'bomb_tick':
      // Intense chest-thumping heartbeat (lub-dub) + urgent FM radar ping
      sub808(ctx, out, { freqStart: 110, freqEnd: 42, duration: 0.1, gain: 0.32, drive: 1 });
      sub808(ctx, out, { freqStart: 98, freqEnd: 38, duration: 0.11, gain: 0.26, drive: 1, delay: 0.12 });
      fmPluck(ctx, out, { carrierHz: 1180, carrierEndHz: 860, modRatio: 2.5, modDepth: 260, duration: 0.06, gain: 0.09 });
      break;

    case 'bomb_pass':
      // Snappy 808 kick + upward synth whip defuse
      sub808(ctx, out, { freqStart: 165, freqEnd: 48, duration: 0.14, gain: 0.32, drive: 1 });
      fmPluck(ctx, out, { carrierHz: 340, carrierEndHz: 1120, modRatio: 2, modDepth: 210, duration: 0.12, gain: 0.13 });
      noiseHit(ctx, out, { duration: 0.045, gain: 0.08, filterType: 'highpass', freqStart: 5400, delay: 0.03 });
      break;

    case 'explosion':
      // Cinematic bass-boosted 808 nuke + distorted shockwave blast + debris crackle
      sub808(ctx, out, { freqStart: 185, freqEnd: 22, duration: 0.85, gain: 0.5, drive: 1 });
      sub808(ctx, out, { freqStart: 110, freqEnd: 20, duration: 0.72, gain: 0.36, drive: 1, delay: 0.05 });
      noiseHit(ctx, out, { duration: 0.82, gain: 0.38, filterType: 'lowpass', freqStart: 2400, freqEnd: 110 });
      noiseHit(ctx, out, { duration: 0.45, gain: 0.22, filterType: 'bandpass', freqStart: 900, freqEnd: 220, delay: 0.14 });
      break;
  }
}
