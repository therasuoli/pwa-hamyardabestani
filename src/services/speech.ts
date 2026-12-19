/**
 * «صدای هوشمند» — the ONE speaking pipeline of the whole app.
 *
 * Cost policy (v1.3.0 — the «کاملاً رایگان» rewrite): the paid Puter/OpenAI
 * voice is GONE. Nothing in the pipeline can cost money or hit a «low
 * balance» ever again. The pipeline uses ONE voice per device at a time:
 *
 *   1) cached open-source audio (memory → Cache API) — instant, free replays;
 *   2) the open-source **Piper** Persian voice (Mana, MIT) — synthesized
 *      locally in the browser via WASM, works offline after its one-time
 *      ~۶۳MB download (opt-in from تنظیمات);
 *   3) the FREE device Persian voice (speechSynthesis) — the DEFAULT
 *      voice of every section, zero download, works offline;
 *   4) the bundled MP3 (offline-first) when the caller provides a
 *      fallback id;
 *   5) silent resolve — the text is always visible on screen.
 *
 * Contract (unchanged since v0.7.0):
 *   - speakPersian()/speakContent()/speakId()/speakIds() never throw and
 *     resolve when the text finished (or when no voice was available);
 *   - cancelPersianSpeech() stops EVERYTHING (Piper audio, bundled clips,
 *     browser utterances) immediately — two voices can never overlap;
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
import { isPiperEngineSupported, piperReadyForSpeech, synthesizePiper } from './piper';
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

/** Local synthesis can take a few seconds for long assistant chunks. */
const ASSISTANT_PIPER_TIMEOUT_MS = 20_000;
/** Short content (letters, words, prompts) falls back sooner. */
const CONTENT_PIPER_TIMEOUT_MS = 10_000;

let speechToken = 0;
let currentPiperAudio: PlayableAudio | null = null;
/** Re-speak the most recent request on the next user gesture (autoplay unlock). */
let lastSpeakAction: (() => void) | null = null;

/**
 * Should this device synthesize with the open-source Piper voice?
 * Only when the parent enabled it in تنظیمات AND the voice is downloaded.
 * The free device Persian voice remains the default ONE voice of the app.
 */
function piperWanted(): boolean {
  return useAudioSettings.getState().piperEnabled && isPiperEngineSupported();
}

/**
 * Resolve text to a playable open-source voice URL (memory → Cache API →
 * local synthesis). Resolves null when Piper is not enabled/ready — never
 * throws, never touches a paid service.
 */
async function piperAudioUrl(text: string, timeoutMs: number): Promise<string | null> {
  if (!piperWanted()) return null;
  if (!(await piperReadyForSpeech())) return null;
  return synthesizePiper(text, timeoutMs);
}

/* ------------------------------------------------------------------ */
/* Playback helpers                                                    */
/* ------------------------------------------------------------------ */

function stopPiperAudio(): void {
  const el = currentPiperAudio;
  currentPiperAudio = null;
  if (el) {
    try {
      el.pause();
    } catch {
      // already stopped
    }
  }
}

/**
 * Play an open-source voice clip (a URL or a ready element) to completion.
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
    // «سرعت سخنگو» — the parent-set playback speed, applied to the clip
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
      if (currentPiperAudio === audio) currentPiperAudio = null;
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
      currentPiperAudio = audio;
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
 * The browser refused to start the audio (no user gesture yet). Show the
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

/** True when any Persian voice path exists right now (Piper or browser). */
export function canSpeakPersian(): boolean {
  return persianSpeechVoice() !== null || isPiperEngineSupported() || typeof navigator === 'undefined' || navigator.onLine !== false;
}

/** Stop ALL speech (Piper audio, bundled clips, browser utterances) at once. */
export function cancelPersianSpeech(): void {
  speechToken += 1;
  lastSpeakAction = null;
  stopBrowserSpeech();
  stopPiperAudio();
  cancelSpeech(); // bundled MP3 engine (one voice at a time)
}

/**
 * Speak Persian text to the child — the enabled open-source voice (same
 * as «دانشیار هوشمند»), with the best browser Persian voice as the
 * always-free default. Long texts are chunked and spoken in order; a
 * newer call stops the previous one. Resolves when playback finished;
 * never throws.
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
  const usePiper = piperWanted();
  // Prefetch pipeline: the next chunk is synthesized WHILE the current one
  // plays, so long texts flow with no dead gap between chunks. Invariant:
  // at the top of iteration i, `prefetch` is the render of chunks[i].
  let prefetch: Promise<string | null> = usePiper
    ? piperAudioUrl(chunks[0], ASSISTANT_PIPER_TIMEOUT_MS)
    : Promise.resolve(null);
  for (let i = 0; i < chunks.length; i += 1) {
    if (token !== speechToken) return;
    const url = await prefetch;
    prefetch =
      usePiper && i + 1 < chunks.length
        ? piperAudioUrl(chunks[i + 1], ASSISTANT_PIPER_TIMEOUT_MS)
        : Promise.resolve(null);
    if (token !== speechToken) return;
    let spoke = false;
    if (url) spoke = await playVoice(url, volume);
    if (token !== speechToken) return;
    // The free device Persian voice — the default ONE voice of the app.
    if (!spoke) spoke = await speakWithBrowser(chunks[i], volume);
    if (!spoke) return; // no voice available — the text stays on screen
  }
}

/**
 * Speak arbitrary Persian content (a letter name, a word, a prompt…) with
 * the open-source voice; `fallbackId` names the bundled MP3 that plays when
 * no voice is available (offline, blocked, failed). This is the function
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

  // Open-source first (when enabled): local Piper synthesis, cached.
  const url = await piperAudioUrl(clean, CONTENT_PIPER_TIMEOUT_MS);
  if (token !== speechToken) return;
  let spoke = false;
  if (url) spoke = await playVoice(url, volume);
  if (token !== speechToken) return;
  if (!spoke) spoke = await speakWithBrowser(clean, volume); // free device voice
  if (token !== speechToken) return;
  if (!spoke && fallbackId) await playVoiceId(fallbackId); // bundled offline voice
}

/** One bundled-clip id, spoken open-source-first (text) with the MP3 as fallback. */
export function speakId(id: AudioId): Promise<void> {
  const text = audioClipText(id);
  return text ? speakContent(text, id) : playVoiceId(id);
}

/**
 * A sequence of bundled-clip ids spoken in order through the unified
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
    const url = await piperAudioUrl(clean, CONTENT_PIPER_TIMEOUT_MS);
    if (token !== speechToken) return;
    let spoke = false;
    if (url) spoke = await playVoice(url, volume);
    if (token !== speechToken) return;
    if (!spoke) {
      spoke = await speakWithBrowser(clean, volume); // free device voice
      if (token !== speechToken) return;
    }
    if (!spoke) await playVoiceId(id);
  }
}

/** The bundled MP3 player, guarded by the «گفتار آموزشی» setting. */
function playVoiceId(id: AudioId): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return Promise.resolve();
  return playId(id);
}

/** Spoken praise after a correct answer — open-source voice, bundled fallback. */
export function speakPraise(): Promise<void> {
  return speakId(PRAISE_IDS[Math.floor(Math.random() * PRAISE_IDS.length)]);
}

/** Spoken encouragement after a wrong answer — open-source voice, bundled fallback. */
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
 * app is idle. With the open-source Piper voice this is 100% free and
 * local — the clips are synthesized once and replay instantly forever,
 * even offline. Skipped when Piper is not enabled/ready (the device voice
 * needs no warming).
 */
export function warmSpeakerPhrases(): void {
  if (!useAudioSettings.getState().voiceEnabled) return;
  if (!piperWanted()) return;
  const ids: AudioId[] = ['fx-welcome', ...PRAISE_IDS, ...TRY_AGAIN_IDS];
  for (const id of ids) {
    const raw = audioClipText(id);
    if (!raw) continue;
    const text = normalizeForSpeech(raw);
    if (text) void synthesizePiper(text);
  }
}
