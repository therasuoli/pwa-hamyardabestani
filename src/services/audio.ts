import { create } from 'zustand';
import { numberAudioIds } from '../utils/number-audio';
import { PERSIAN_ALPHABET } from '../content/alphabet';
import { READING_AUDIO_COUNT } from '../content/reading-words';
import { COLORS, SHAPES } from '../content/colors-shapes';
import { DICTATION_WORDS } from '../content/dictation';

// Re-exported for convenience: most call-sites only touch this module.
export { numberAudioIds };

/**
 * Audio service — the bundled (offline) sound engine.
 *
 * Voice content (letter names, words, numbers, prompts, praise) plays from
 * bundled MP3 files in `public/audio/` (generated with a neural Persian
 * voice, see scripts/generate-audio.py), so speech works fully offline on
 * every device. Since v1.3.0 this engine is the OFFLINE FALLBACK layer of
 * the unified speaking pipeline in services/speech.ts — the default voice
 * is the free device Persian voice, with the open-source Piper voice as an
 * opt-in upgrade and these clips as the no-network fallback. Short game
 * effects (correct/wrong/tap chimes) are synthesized on the fly with the
 * Web Audio API, no assets needed.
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
  /** Playback speed of the voice (0.85..1.4; 1.15 = faster, fluent). */
  speechRate: number;
  /**
   * Use the open-source Piper voice (Mana, MIT) instead of the FREE device
   * Persian voice. OFF by default: Piper needs a one-time ~۶۳MB voice
   * download (then works fully offline, free and unlimited). The device
   * voice costs nothing and needs no download.
   */
  piperEnabled: boolean;
  setSfxEnabled: (v: boolean) => void;
  setVoiceEnabled: (v: boolean) => void;
  setVolume: (v: number) => void;
  setSpeechRate: (v: number) => void;
  setPiperEnabled: (v: boolean) => void;
}

const STORAGE_KEY = 'hamyar.audio';

interface PersistedAudio {
  sfxEnabled: boolean;
  voiceEnabled: boolean;
  volume: number;
  speechRate: number;
  piperEnabled: boolean;
}

function clampRate(v: number): number {
  return Math.min(1.4, Math.max(0.85, v));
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
        speechRate: typeof p.speechRate === 'number' ? clampRate(p.speechRate) : 1.15,
        piperEnabled: p.piperEnabled ?? false,
      };
    }
  } catch {
    // corrupted storage — fall back to defaults
  }
  return { sfxEnabled: true, voiceEnabled: true, volume: 0.9, speechRate: 1.15, piperEnabled: false };
}

function persist(s: AudioSettings): void {
  try {
    const data: PersistedAudio = {
      sfxEnabled: s.sfxEnabled,
      voiceEnabled: s.voiceEnabled,
      volume: s.volume,
      speechRate: s.speechRate,
      piperEnabled: s.piperEnabled,
    };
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
  setSpeechRate: (v) => {
    set({ speechRate: clampRate(v) });
    persist(get());
  },
  setPiperEnabled: (v) => {
    set({ piperEnabled: v });
    persist(get());
  },
}));

/* ------------------------------------------------------------------ */
/* Audio unlock (mobile autoplay policies) & background warm-up         */
/* ------------------------------------------------------------------ */

/**
 * A 20 ms silent WAV (data URI). Playing it once from a user-gesture
 * handler "unlocks" HTMLAudio playback on iOS/Safari and resumes the
 * Web Audio context — afterwards every bundled clip can play freely.
 */
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';

let unlocked = false;

/** Must be called from a real user gesture (pointerdown/keydown). */
export function unlockAudioOnce(): void {
  if (unlocked) return;
  unlocked = true;
  getCtx(); // create + resume the Web Audio context inside the gesture
  try {
    const el = new Audio(SILENT_WAV_DATA_URI);
    el.volume = 0;
    const played = el.play();
    if (played && typeof played.then === 'function') {
      void played.then(() => el.pause()).catch(() => {});
    }
  } catch {
    // unlock is best-effort — playback still works on modern browsers
  }
}

/** Install one-time gesture listeners that unlock audio playback. */
export function setupAudioUnlock(): void {
  if (typeof window === 'undefined') return;
  window.addEventListener('pointerdown', unlockAudioOnce, { once: true, capture: true });
  window.addEventListener('keydown', unlockAudioOnce, { once: true, capture: true });
}

/** Every bundled audio id (used to pre-warm the offline audio cache). */
export function allAudioIds(): AudioId[] {
  const ids: AudioId[] = [...PRAISE_IDS, ...TRY_AGAIN_IDS];
  ids.push(
    'fx-done',
    'fx-great',
    'fx-welcome',
    'prompt-letter-name',
    'prompt-next-letter',
    'prompt-missing-letter',
    'prompt-count-dots',
    'prompt-choose-sum',
    'prompt-choose-difference',
    'prompt-choose-product',
    'prompt-which-bigger',
    'prompt-listen',
    'prompt-dict-listen',
    'op-plus',
    'op-minus',
    'op-times',
    'op-divided',
    'op-equals',
    'op-and',
    'q-howmuch',
  );
  for (let n = 0; n <= 100; n++) ids.push(`num-${n}`);
  for (const n of [200, 300, 400, 500, 600, 700, 800, 900, 1000]) ids.push(`num-${n}`);
  // Only the words with bundled audio (read-0 … read-15) are pre-warmed;
  // words appended in v0.5.0+ are silent by design.
  for (let i = 0; i < READING_AUDIO_COUNT; i++) ids.push(`read-${i}`);
  for (const l of PERSIAN_ALPHABET) {
    ids.push(`letter-${l.id}`, `word-${l.id}`, `prompt-find-letter-${l.id}`, `prompt-first-letter-${l.id}`);
  }
  for (const c of COLORS) ids.push(`color-${c.id}`, `prompt-tap-color-${c.id}`);
  for (const s of SHAPES) ids.push(`shape-${s.id}`, `prompt-find-shape-${s.id}`);
  ids.push('prompt-which-shape-color');
  for (const w of DICTATION_WORDS) ids.push(`dict-${w.id}`);
  return ids;
}

/**
 * Pre-fetch every bundled clip into the service-worker's runtime audio
 * cache so the app is fully audible offline. Runs in small background
 * chunks and stops quietly when offline. Safe to call once per session.
 */
export async function warmAudioCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  // Only useful when a service worker is controlling the page (it owns the cache).
  if (typeof navigator !== 'undefined' && !navigator.serviceWorker?.controller) return;
  try {
    const cache = await caches.open('hamyar-audio');
    for (const id of allAudioIds()) {
      const url = audioUrl(id);
      const hit = await cache.match(url);
      if (hit) continue;
      try {
        await fetch(url);
      } catch {
        return; // went offline mid-warm-up
      }
      await new Promise((r) => setTimeout(r, 40)); // stay gentle on slow networks
    }
  } catch {
    // cache API unavailable — nothing to warm
  }
}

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

/** The clip that is playing right now — cancelSpeech() pauses it. */
let currentAudio: HTMLAudioElement | null = null;

/* ------------------------------------------------------------------ */
/* Blocked-playback recovery (mobile autoplay policies)                */
/* ------------------------------------------------------------------ */

/**
 * Tiny React store for the "touch once to enable sound" hint. Shown when a
 * clip is rejected with NotAllowedError (the browser blocked playback
 * because there was no user gesture yet); hidden as soon as any clip plays.
 */
export const useAudioHint = create<{ visible: boolean; show: () => void; hide: () => void }>((set) => ({
  visible: false,
  show: () => set({ visible: true }),
  hide: () => set({ visible: false }),
}));

let blockedRetryId: AudioId | null = null;
let retryListenerInstalled = false;

/**
 * The browser refused to play a clip (no user gesture yet). Remember the id
 * and — on the very next tap or key press — unlock audio and replay the clip
 * that was lost, so the child never silently misses the letter sound.
 */
function scheduleBlockedRetry(id: AudioId): void {
  blockedRetryId = id;
  useAudioHint.getState().show();
  if (retryListenerInstalled || typeof window === 'undefined') return;
  retryListenerInstalled = true;
  const retry = () => {
    retryListenerInstalled = false;
    const idToReplay = blockedRetryId;
    blockedRetryId = null;
    unlockAudioOnce();
    useAudioHint.getState().hide();
    if (idToReplay) void playId(idToReplay);
  };
  window.addEventListener('pointerdown', retry, { once: true, capture: true });
  window.addEventListener('keydown', retry, { once: true, capture: true });
}

function playElement(id: AudioId, volume: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        if (currentAudio === el) currentAudio = null;
        resolve();
      }
    };
    let el: HTMLAudioElement | null = null;
    try {
      el = new Audio(audioUrl(id));
      el.volume = volume;
      el.preload = 'auto';
      el.addEventListener('ended', done);
      el.addEventListener('error', done);
      // Never let a stuck element hang the sequence.
      const guard = setTimeout(done, 20_000);
      el.addEventListener('ended', () => clearTimeout(guard));
      // One voice at a time: a fresh clip politely stops the previous one.
      if (currentAudio && currentAudio !== el) {
        try {
          currentAudio.pause();
        } catch {
          // previous clip already stopped
        }
      }
      currentAudio = el;
      void el.play().catch((err: unknown) => {
        const name = (err as { name?: string } | undefined)?.name ?? '';
        if (name === 'NotAllowedError') scheduleBlockedRetry(id);
        clearTimeout(guard);
        done();
      });
      useAudioHint.getState().hide();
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
  // Also stop the clip that is currently playing — leaving a page should not
  // leave the letter sound talking in the background.
  const el = currentAudio;
  currentAudio = null;
  if (el) {
    try {
      el.pause();
    } catch {
      // element already stopped
    }
  }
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

/** Two-tone "school bell" for the daily class-schedule alarm. */
export function playAlarmChime(): void {
  if (!useAudioSettings.getState().sfxEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  // ding — ding — ding (E5, C5, E5) with a soft triangle wave
  tone(ctx, { freq: 659.25, start: 0, duration: 0.3, type: 'triangle', gain: 0.2 });
  tone(ctx, { freq: 523.25, start: 0.35, duration: 0.3, type: 'triangle', gain: 0.18 });
  tone(ctx, { freq: 659.25, start: 0.7, duration: 0.45, type: 'triangle', gain: 0.2 });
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

/** Audio id for a reading-word file (index into READING_WORDS). */
export function readingWordAudioId(index: number): AudioId {
  return `read-${index}`;
}
