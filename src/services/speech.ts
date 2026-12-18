/**
 * «صدای هوشمند» — the ONE speaking pipeline of the whole app.
 *
 * Since v0.9.0 every section speaks exactly like «دانشیار هوشمند»: the same
 * natural AI Persian voice, obtained through the same chain and cached the
 * same way. Order of preference for every voice request:
 *
 *   1) cached AI audio (memory → Cache API) — instant, also works offline
 *      once a phrase has been heard before;
 *   2) Puter AI TTS with the OpenAI provider — the only Puter provider that
 *      pronounces Persian intelligibly (the Puter default engine, AWS Polly,
 *      has NO Persian voice at all: passing 'fa-IR' there makes Polly read
 *      Persian letters with an English voice — the garbled sound of
 *      v0.7.0). That path is intentionally never used.
 *   3) the bundled MP3 (offline-first, always natural) when the caller
 *      provides a fallback id;
 *   4) browser speechSynthesis with the best-ranked Persian voice;
 *   5) silent resolve — the text is always visible on screen, so nothing
 *      ever blocks the lesson.
 *
 * Contract (unchanged since v0.7.0):
 *   - speakPersian()/speakContent()/speakId()/speakIds() never throw and
 *     resolve when the text finished (or when no voice was available);
 *   - cancelPersianSpeech() stops EVERYTHING (AI audio, bundled clips,
 *     browser utterances) immediately;
 *   - the app's «گفتار آموزشی» toggle and volume are honored.
 */

import {
  useAudioHint,
  useAudioSettings,
  cancelSpeech,
  playId,
  PRAISE_IDS,
  TRY_AGAIN_IDS,
  type AudioId,
} from './audio';
import { isOnline, loadPuter } from './puter';
import {
  chunkForSpeech,
  normalizeForSpeech,
  SPEECH_CHUNK_MAX,
  audioClipText,
} from '../utils/speech-text';

// Back-compat re-exports: the pure text helpers used to live here.
export { chunkForSpeech, normalizeForSpeech, SPEECH_CHUNK_MAX, audioClipText } from '../utils/speech-text';
export { intToPersianWords } from '../utils/speech-text';

/* ------------------------------------------------------------------ */
/* Voice sources                                                       */
/* ------------------------------------------------------------------ */

interface PlayableAudio {
  play(): Promise<void> | void;
  pause(): void;
  volume?: number;
  playbackRate?: number;
  preservesPitch?: boolean;
  webkitPreservesPitch?: boolean;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

const ASSISTANT_TTS_TIMEOUT_MS = 20_000;
/** Short content (letters, words, prompts) falls back sooner. */
const CONTENT_TTS_TIMEOUT_MS = 9_000;
/** Fluent, lively teacher style for the kid-facing OpenAI voice. */
const OPENAI_TTS_INSTRUCTIONS =
  'صدای یک معلم مهربان و پرانرژی فارسی‌زبان برای کودک ۶ تا ۱۲ ساله؛ روان، شیوا و شاد بخوان و مکث طولانی نگیر.';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('tts-timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('tts-failed'));
      },
    );
  });
}

let speechToken = 0;
let currentAiAudio: PlayableAudio | null = null;
/** After repeated total failures, rest for a while instead of stalling each tap. */
let puterTtsFailures = 0;
/** Re-speak the most recent request on the next user gesture (autoplay unlock). */
let lastSpeakAction: (() => void) | null = null;

/* ------------------------------------------------------------------ */
/* AI audio cache (memory → Cache API → Puter)                         */
/* ------------------------------------------------------------------ */

const AI_SPEECH_CACHE = 'hamyar-ai-speech';
const MEMORY_URL_CAP = 100;
/** text → blob URL of the rendered AI voice. */
const aiUrlMemory = new Map<string, string>();
/** text → in-flight render, so rapid taps share one request. */
const aiUrlInFlight = new Map<string, Promise<string | null>>();

function cacheRequestUrl(text: string): string {
  return `https://hamyar.local/ai-speech/${encodeURIComponent(text)}`;
}

/** Extract a playable URL from a Puter txt2speech result (narrowly typed). */
function extractAudioSrc(result: unknown): string | null {
  if (typeof result === 'string' && result) return result;
  if (result !== null && typeof result === 'object') {
    const r = result as { src?: unknown; url?: unknown };
    if (typeof r.src === 'string' && r.src) return r.src;
    if (typeof r.url === 'string' && r.url) return r.url;
  }
  return null;
}

function rememberUrl(text: string, url: string): string {
  if (aiUrlMemory.size >= MEMORY_URL_CAP) {
    const oldest = aiUrlMemory.keys().next().value;
    if (oldest !== undefined) aiUrlMemory.delete(oldest);
  }
  aiUrlMemory.set(text, url);
  return url;
}

/**
 * Resolve text to a playable AI audio URL — memory, persisted Cache API,
 * then Puter. The rendered clip is stored in the Cache API, so the SECOND
 * time a child hears a letter/word it plays instantly, even offline.
 * Resolves null when nothing is available. Never throws.
 */
async function aiSpeechUrl(text: string, timeoutMs: number): Promise<string | null> {
  const memo = aiUrlMemory.get(text);
  if (memo) return memo;

  const inFlight = aiUrlInFlight.get(text);
  if (inFlight) return inFlight;

  const job = (async (): Promise<string | null> => {
    // 1) persisted cache
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open(AI_SPEECH_CACHE);
        const hit = await cache.match(cacheRequestUrl(text));
        if (hit && hit.ok) {
          const blob = await hit.blob();
          return rememberUrl(text, URL.createObjectURL(blob));
        }
      }
    } catch {
      // Cache API unavailable — continue to Puter
    }

    // 2) Puter AI TTS (OpenAI provider — intelligible Persian)
    if (puterTtsFailures >= 2 || !isOnline()) return null;
    const puter = await loadPuter();
    if (!puter) return null;
    try {
      const result = await withTimeout(
        puter.ai.txt2speech(text, {
          provider: 'openai',
          model: 'gpt-4o-mini-tts',
          voice: 'alloy',
          instructions: OPENAI_TTS_INSTRUCTIONS,
        }),
        timeoutMs,
      );
      const src = extractAudioSrc(result);
      if (!src) return null;
      // A successful render means the network path works again — lift the
      // failure cooldown so a temporary outage never disables speech until
      // the next reload.
      puterTtsFailures = 0;
      try {
        const response = await fetch(src);
        if (!response.ok) throw new Error('tts-fetch-failed');
        const blob = await response.blob();
        if (typeof caches !== 'undefined') {
          const cache = await caches.open(AI_SPEECH_CACHE);
          await cache.put(cacheRequestUrl(text), new Response(blob));
        }
        return rememberUrl(text, URL.createObjectURL(blob));
      } catch {
        return src; // could not persist — still playable for this session
      }
    } catch {
      puterTtsFailures += 1;
      return null;
    }
  })();

  aiUrlInFlight.set(text, job);
  try {
    return await job;
  } finally {
    aiUrlInFlight.delete(text);
  }
}

/* ------------------------------------------------------------------ */
/* Playback helpers                                                    */
/* ------------------------------------------------------------------ */

function stopAiAudio(): void {
  const el = currentAiAudio;
  currentAiAudio = null;
  if (el) {
    try {
      el.pause();
    } catch {
      // already stopped
    }
  }
}

/**
 * Play an AI voice clip (a URL or a ready element) to completion.
 * Resolves `true` when it really finished playing; never throws.
 */
function playVoice(voice: string | PlayableAudio, volume: number): Promise<boolean> {
  return new Promise((resolve) => {
    let el: PlayableAudio | null;
    if (typeof voice === 'string') {
      try {
        el = new Audio(voice);
      } catch {
        resolve(false);
        return;
      }
    } else {
      el = voice;
    }
    const audio = el;
    if (typeof audio.volume === 'number') audio.volume = volume;
    // «سرعت سخنگو» — the parent-set playback speed, applied to the AI clip
    // itself. preservesPitch keeps the voice natural (no chipmunk effect);
    // the webkit alias covers older Safari.
    const rate = useAudioSettings.getState().speechRate;
    if (typeof audio.playbackRate === 'number') {
      audio.playbackRate = rate;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
    }

    let settled = false;
    let streamFailed = false;
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      window.clearTimeout(guard);
      if (currentAiAudio === audio) currentAiAudio = null;
      resolve(ok);
    };
    const guard = window.setTimeout(() => finish(!streamFailed), 120_000);

    audio.addEventListener?.('error', () => {
      streamFailed = true;
      finish(false);
    });
    audio.addEventListener?.('ended', () => finish(true));

    try {
      const played = audio.play();
      if (played && typeof played.then === 'function') {
        played.then(
          () => {
            useAudioHint.getState().hide();
          },
          (err: unknown) => {
            const name = (err as { name?: string } | undefined)?.name ?? '';
            if (name === 'NotAllowedError') scheduleBlockedRetry();
            finish(false);
          },
        );
      }
      currentAiAudio = audio;
    } catch (err: unknown) {
      const name = (err as { name?: string } | undefined)?.name ?? '';
      if (name === 'NotAllowedError') scheduleBlockedRetry();
      finish(false);
    }
  });
}

/* ------------------------------ browser ------------------------------ */

function rankedPersianVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang?.toLowerCase().startsWith('fa'))
    .sort((a, b) => persianVoiceScore(b) - persianVoiceScore(a));
}

function persianVoiceScore(voice: SpeechSynthesisVoice): number {
  let score = 0;
  const lang = voice.lang?.toLowerCase() ?? '';
  if (lang === 'fa-ir') score += 4;
  else if (lang.startsWith('fa')) score += 2;
  const name = voice.name.toLowerCase();
  if (name.includes('google')) score += 2; // Google فارسی (Android/Chrome)
  if (name.includes('dilara') || name.includes('dariush') || name.includes('persian') || voice.name.includes('فارسی'))
    score += 2;
  if (voice.localService) score += 1;
  return score;
}

function persianSpeechVoice(): SpeechSynthesisVoice | null {
  return rankedPersianVoices()[0] ?? null;
}

let browserDone: (() => void) | null = null;

function stopBrowserSpeech(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    // best-effort
  }
  const done = browserDone;
  browserDone = null;
  done?.();
}

/** Resolve `true` only when the utterance really finished; never throws. */
function speakWithBrowser(chunk: string, volume: number): Promise<boolean> {
  return new Promise((resolve) => {
    const voice = persianSpeechVoice();
    if (!voice) {
      resolve(false);
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(chunk);
      utter.lang = voice.lang;
      utter.voice = voice;
      // Fluent pace × the parent-set speed (kept inside the sensible band).
      utter.rate = Math.min(2, 0.95 * useAudioSettings.getState().speechRate);
      utter.pitch = 1;
      utter.volume = volume;
      let settled = false;
      const finish = (): void => {
        if (settled) return;
        settled = true;
        browserDone = null;
        window.clearTimeout(guard);
        resolve(true);
      };
      const guard = window.setTimeout(finish, 2000 + chunk.length * 180);
      utter.onend = finish;
      utter.onerror = finish;
      browserDone = finish;
      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Blocked-playback recovery (mobile autoplay policies)                 */
/* ------------------------------------------------------------------ */

let blockedRetryInstalled = false;

/**
 * The browser refused to start the AI audio (no user gesture yet). Show the
 * same friendly hint as bundled clips and re-speak the lost text on the
 * very next tap — inside a real gesture, so playback is allowed.
 */
function scheduleBlockedRetry(): void {
  useAudioHint.getState().show();
  if (blockedRetryInstalled || typeof window === 'undefined') return;
  blockedRetryInstalled = true;
  const retry = (): void => {
    blockedRetryInstalled = false;
    useAudioHint.getState().hide();
    lastSpeakAction?.();
  };
  window.addEventListener('pointerdown', retry, { once: true, capture: true });
  window.addEventListener('keydown', retry, { once: true, capture: true });
}

/* ------------------------------------------------------------------ */
/* Public API                                                           */
/* ------------------------------------------------------------------ */

/** True when any Persian voice path exists right now (AI or browser). */
export function canSpeakPersian(): boolean {
  return persianSpeechVoice() !== null || isOnline();
}

/** Stop ALL speech (AI audio, bundled clips, browser utterances) at once. */
export function cancelPersianSpeech(): void {
  speechToken += 1;
  lastSpeakAction = null;
  stopBrowserSpeech();
  stopAiAudio();
  cancelSpeech(); // bundled MP3 engine (one voice at a time)
}

/**
 * Speak Persian text to the child — the natural AI voice (same as
 * «دانشیار هوشمند»), with the best browser Persian voice as the last
 * resort. Long texts are chunked and spoken in order; a newer call stops
 * the previous one. Resolves when playback finished; never throws.
 */
export async function speakPersian(text: string): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return;
  const clean = normalizeForSpeech(text);
  if (!clean) return;
  cancelPersianSpeech();
  const token = speechToken;
  lastSpeakAction = () => void speakPersian(text);
  const volume = useAudioSettings.getState().volume;
  const chunks = chunkForSpeech(clean);
  // Prefetch pipeline: the next chunk is rendered WHILE the current one
  // plays, so long texts flow with no dead gap between chunks. Invariant:
  // at the top of iteration i, `prefetch` is the render of chunks[i].
  let prefetch: Promise<string | null> = aiSpeechUrl(chunks[0], ASSISTANT_TTS_TIMEOUT_MS);
  for (let i = 0; i < chunks.length; i += 1) {
    if (token !== speechToken) return;
    const url = await prefetch;
    prefetch = i + 1 < chunks.length ? aiSpeechUrl(chunks[i + 1], ASSISTANT_TTS_TIMEOUT_MS) : Promise.resolve(null);
    if (token !== speechToken) return;
    let spoke = false;
    if (url) spoke = await playVoice(url, volume);
    if (token !== speechToken) return;
    if (!spoke) spoke = await speakWithBrowser(chunks[i], volume);
    if (!spoke) return; // no voice available — the text stays on screen
  }
}

/**
 * Speak arbitrary Persian content (a letter name, a word, a prompt…) with
 * the AI voice; `fallbackId` names the bundled MP3 that plays when the AI
 * path is unavailable (offline, blocked, failed). This is the function
 * every learning module uses — one voice everywhere.
 */
export async function speakContent(text: string, fallbackId?: AudioId): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return;
  const clean = normalizeForSpeech(text);
  if (!clean) {
    if (fallbackId) await playVoiceId(fallbackId);
    return;
  }
  cancelPersianSpeech();
  const token = speechToken;
  lastSpeakAction = () => void speakContent(text, fallbackId);
  const volume = useAudioSettings.getState().volume;

  const url = await aiSpeechUrl(clean, CONTENT_TTS_TIMEOUT_MS);
  if (token !== speechToken) return;
  if (url && (await playVoice(url, volume))) return;
  if (token !== speechToken) return;
  if (fallbackId) await playVoiceId(fallbackId); // bundled offline voice
}

/** One bundled-clip id, spoken AI-first (text) with the MP3 as fallback. */
export function speakId(id: AudioId): Promise<void> {
  const text = audioClipText(id);
  return text ? speakContent(text, id) : playVoiceId(id);
}

/**
 * A sequence of bundled-clip ids spoken in order through the unified AI
 * pipeline (e.g. «صد و بیست و سه» or prompt + number). A newer call stops
 * the previous one.
 */
export async function speakIds(ids: readonly AudioId[]): Promise<void> {
  cancelPersianSpeech();
  const token = speechToken;
  lastSpeakAction = () => void speakIds(ids);
  for (const id of ids) {
    if (token !== speechToken) return;
    const text = audioClipText(id);
    if (!text) {
      await playVoiceId(id);
      continue;
    }
    const volume = useAudioSettings.getState().volume;
    const clean = normalizeForSpeech(text);
    if (!clean) continue;
    const url = await aiSpeechUrl(clean, CONTENT_TTS_TIMEOUT_MS);
    if (token !== speechToken) return;
    let spoke = false;
    if (url) spoke = await playVoice(url, volume);
    if (token !== speechToken) return;
    if (!spoke) await playVoiceId(id);
  }
}

/** The bundled MP3 player, guarded by the «گفتار آموزشی» setting. */
function playVoiceId(id: AudioId): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return Promise.resolve();
  return playId(id);
}

/** Spoken praise after a correct answer — AI voice, bundled fallback. */
export function speakPraise(): Promise<void> {
  return speakId(PRAISE_IDS[Math.floor(Math.random() * PRAISE_IDS.length)]);
}

/** Spoken encouragement after a wrong answer — AI voice, bundled fallback. */
export function speakTryAgain(): Promise<void> {
  return speakId(TRY_AGAIN_IDS[Math.floor(Math.random() * TRY_AGAIN_IDS.length)]);
}

/** Speak the name of a letter (e.g. «بِ») through the unified pipeline. */
export function speakLetter(letterId: string): Promise<void> {
  return speakId(`letter-${letterId}`);
}

/** Speak the example word of a letter (e.g. «باران») through the pipeline. */
export function speakExampleWord(letterId: string): Promise<void> {
  return speakId(`word-${letterId}`);
}

/**
 * Warm the speaker's cache with the phrases a child hears ALL THE TIME
 * (welcome, praise, try-again). Called once per session from App when the
 * app is idle — afterwards those reactions play instantly, even offline
 * (the rendered AI voice is persisted in the Cache API).
 */
export function warmSpeakerPhrases(): void {
  if (!useAudioSettings.getState().voiceEnabled) return;
  if (puterTtsFailures >= 2 || !isOnline()) return;
  const ids: AudioId[] = ['fx-welcome', ...PRAISE_IDS, ...TRY_AGAIN_IDS];
  for (const id of ids) {
    const raw = audioClipText(id);
    if (!raw) continue;
    const text = normalizeForSpeech(raw);
    if (text) void aiSpeechUrl(text, CONTENT_TTS_TIMEOUT_MS);
  }
}
