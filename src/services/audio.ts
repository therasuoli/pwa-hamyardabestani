import { create } from 'zustand';
import { numberAudioIds } from '../utils/number-audio';

// Re-exported for convenience: most call-sites only touch this module.
export { numberAudioIds };

/**
 * Audio service — the single sound pipeline of the app.
 *
 * Voice content (letter names, words, numbers, prompts, praise) plays from
 * bundled MP3 files in `public/audio/` (generated with a neural Persian
 * voice, see scripts/generate-audio.py), so speech works fully offline on
 * every device — even where the browser has no Persian speech-synthesis
 * voice installed. Short game effects (correct/wrong/tap chimes) are
 * synthesized on the fly with the Web Audio API, no assets needed.
 *
 * Everything degrades silently (resolves, never throws) when audio is not
 * available (e.g. tests, very old browsers) so gameplay never breaks.
 */

export type AudioId = string;

/* ------------------------------------------------------------------ */
/* Settings store (persisted in localStorage)                          */
/* ------------------------------------------------------------------ */

interface AudioSettings {
  /** Game sound effects (chimes, buzzes). */
  sfxEnabled: boolean;
  /** Spoken voice content (letters, words, numbers, praise). */
  voiceEnabled: boolean;
  /** 0..1 */
  volume: number;
  setSfxEnabled: (v: boolean) => void;
  setVoiceEnabled: (v: boolean) => void;
  setVolume: (v: number) => void;
}

const STORAGE_KEY = 'hamyar.audio';

interface PersistedAudio {
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  volume: number;
}

function loadPersisted(): PersistedAudio {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PersistedAudio>;
      return {
        sfxEnabled: p.sfxEnabled ?? true,
        voiceEnabled: p.voiceEnabled ?? true,
        volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : 0.9,
      };
    }
  } catch {
    // corrupted storage — fall back to defaults
  }
  return { sfxEnabled: true, voiceEnabled: true, volume: 0.9 };
}

function persist(s: AudioSettings): void {
  try {
    const data: PersistedAudio = { sfxEnabled: s.sfxEnabled, voiceEnabled: s.voiceEnabled, volume: s.volume };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable — keep in-memory settings only
  }
}

export const useAudioSettings = create<AudioSettings>((set, get) => ({
  ...loadPersisted(),
  setSfxEnabled: (v) => {
    set({ sfxEnabled: v });
    persist(get());
  },
  setVoiceEnabled: (v) => {
    set({ voiceEnabled: v });
    persist(get());
  },
  setVolume: (v) => {
    set({ volume: Math.min(1, Math.max(0, v)) });
    persist(get());
  },
}));

/* ------------------------------------------------------------------ */
/* File playback                                                       */
/* ------------------------------------------------------------------ */

/** Resolve an audio id to its URL, honoring the GitHub Pages base path. */
export function audioUrl(id: AudioId): string {
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/+$/, '');
  return `${base}/audio/${id}.mp3`;
}

function filePlaybackAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.Audio === 'function';
}

/** Bumped to invalidate any in-flight sequence when a new one starts. */
let sequenceToken = 0;

function playElement(id: AudioId, volume: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    try {
      const el = new Audio(audioUrl(id));
      el.volume = volume;
      el.addEventListener('ended', done);
      el.addEventListener('error', done);
      // Never let a stuck element hang the sequence.
      const guard = setTimeout(done, 20_000);
      el.addEventListener('ended', () => clearTimeout(guard));
      void el.play().catch(() => {
        clearTimeout(guard);
        done();
      });
    } catch {
      done();
    }
  });
}

/** Play one bundled audio clip (voice content). Resolves when finished. */
export function playId(id: AudioId): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return Promise.resolve();
  if (!filePlaybackAvailable()) return Promise.resolve();
  return playElement(id, useAudioSettings.getState().volume);
}

/** Play clips one after another; a newer call cancels the previous one. */
export async function playSequence(ids: readonly AudioId[]): Promise<void> {
  cancelSpeech();
  const token = ++sequenceToken;
  for (const id of ids) {
    if (token !== sequenceToken) return;
    await playId(id);
  }
}

/** Stop any in-flight sequence (e.g. when navigating away). */
export function cancelSpeech(): void {
  sequenceToken++;
}

/* ------------------------------------------------------------------ */
/* Synthesized sound effects (Web Audio, no assets)                    */
/* ------------------------------------------------------------------ */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

interface ToneOpts {
  freq: number;
  start: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
}

function tone(ctx: AudioContext, { freq, start, duration, type = 'sine', gain = 0.18 }: ToneOpts): void {
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  const t0 = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  vol.gain.setValueAtTime(0.0001, t0);
  vol.gain.exponentialRampToValueAtTime(gain * useAudioSettings.getState().volume, t0 + 0.02);
  vol.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(vol);
  vol.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

/** Bright three-note "correct" chime (C5–E5–G5). */
export function sfxCorrect(): void {
  if (!useAudioSettings.getState().sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, { freq: 523.25, start: 0, duration: 0.12 });
  tone(ctx, { freq: 659.25, start: 0.1, duration: 0.12 });
  tone(ctx, { freq: 783.99, start: 0.2, duration: 0.22, gain: 0.22 });
}

/** Gentle low "try again" buzz — never scary. */
export function sfxWrong(): void {
  if (!useAudioSettings.getState().sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, { freq: 233.08, start: 0, duration: 0.18, type: 'triangle', gain: 0.14 });
  tone(ctx, { freq: 185.0, start: 0.16, duration: 0.22, type: 'triangle', gain: 0.14 });
}

/** Soft tap click for card interactions. */
export function sfxTap(): void {
  if (!useAudioSettings.getState().sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, { freq: 880, start: 0, duration: 0.06, type: 'sine', gain: 0.1 });
}

/* ------------------------------------------------------------------ */
/* Friendly phrase helpers                                             */
/* ------------------------------------------------------------------ */

export const PRAISE_IDS: readonly AudioId[] = ['fx-praise-1', 'fx-praise-2', 'fx-praise-3', 'fx-praise-4'];
export const TRY_AGAIN_IDS: readonly AudioId[] = ['fx-try-1', 'fx-try-2'];

function pickRandom(ids: readonly AudioId[]): AudioId {
  return ids[Math.floor(Math.random() * ids.length)];
}

/** Spoken praise after a correct answer (random phrase). */
export function playPraise(): Promise<void> {
  return playId(pickRandom(PRAISE_IDS));
}

/** Spoken encouragement after a wrong answer (random phrase). */
export function playTryAgain(): Promise<void> {
  return playId(pickRandom(TRY_AGAIN_IDS));
}

/* ------------------------------------------------------------------ */
/* Small domain helpers                                                */
/* ------------------------------------------------------------------ */

/** Speak the name of a letter (e.g. «بِ»). */
export function speakLetter(letterId: string): Promise<void> {
  return playSequence([`letter-${letterId}`]);
}

/** Speak the example word of a letter (e.g. «باران»). */
export function speakExampleWord(letterId: string): Promise<void> {
  return playSequence([`word-${letterId}`]);
}

/** Audio id for a reading-word file (index into READING_WORDS). */
export function readingWordAudioId(index: number): AudioId {
  return `read-${index}`;
}
