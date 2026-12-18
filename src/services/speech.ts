/**
 * «صدای هوشمند» — the Persian AI speaking pipeline.
 *
 * Dynamic text (assistant replies, AI dictation words, reading words that
 * have no bundled MP3) is spoken through this service. Order of preference:
 *
 *   1) Puter AI TTS with the OpenAI provider — the only Puter provider that
 *      pronounces Persian intelligibly. The Puter default engine (AWS Polly)
 *      has NO Persian voice at all: passing 'fa-IR' there makes Polly read
 *      Persian letters with an English voice — the garbled, unintelligible
 *      sound reported in v0.7.0. That path is intentionally never used.
 *   2) browser speechSynthesis with the best-ranked Persian voice
 *      (offline, device-dependent).
 *   3) silent resolve — the text is always visible on screen, so nothing
 *      ever blocks the lesson.
 *
 * Contract kept from v0.7.0 (call-sites unchanged in spirit):
 *   - speakPersian() never throws and resolves when the text finished
 *     (or when no voice was available);
 *   - cancelPersianSpeech() stops playback immediately;
 *   - canSpeakPersian() reports whether any voice path exists;
 *   - the app's «گفتار آموزشی» toggle and volume are honored.
 */

import { useAudioHint, useAudioSettings } from './audio';
import { isOnline, loadPuter } from './puter';

/** Max characters per spoken chunk — keeps every request snappy. */
export const SPEECH_CHUNK_MAX = 180;

/* ------------------------------------------------------------------ */
/* Text normalization                                                  */
/* ------------------------------------------------------------------ */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toAsciiDigits(s: string): string {
  return s.replace(/[۰-۹٠-٩]/g, (d) => {
    const pi = PERSIAN_DIGITS.indexOf(d);
    if (pi >= 0) return String(pi);
    return String(ARABIC_DIGITS.indexOf(d));
  });
}

const ONES = ['صفر', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];

/** Persian number words for 0..999999 (plenty for kid-facing sentences). */
export function intToPersianWords(n: number): string {
  const safe = Math.max(0, Math.floor(n));
  if (safe < 10) return ONES[safe];
  const parts: string[] = [];
  const thousands = Math.floor(safe / 1000);
  if (thousands > 0) parts.push(thousands === 1 ? 'هزار' : `${intToPersianWords(thousands)} هزار`);
  const rest = safe % 1000;
  if (rest > 0) {
    const seg: string[] = [];
    const h = Math.floor(rest / 100);
    const t = Math.floor((rest % 100) / 10);
    const o = rest % 10;
    if (h > 0) seg.push(HUNDREDS[h]);
    if (t === 1) seg.push(TEENS[o]);
    else {
      if (t >= 2) seg.push(TENS[t]);
      if (o > 0) seg.push(ONES[o]);
    }
    parts.push(seg.join(' و '));
  }
  return parts.join(' و ');
}

/**
 * Prepare AI text for speaking: strip Markdown and emoji (a TTS voice
 * reads them as noise), turn every number into Persian words (voices
 * mispronounce digit runs), and collapse whitespace. Pure function.
 */
export function normalizeForSpeech(text: string): string {
  let t = text;
  t = t.replace(/```[\s\S]*?```/g, ' ');
  t = t.replace(/[`*_#>~[\]()]/g, ' ');
  // emoji, arrows/dingbats, variation selectors and zero-width joiners
  t = t.replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{200D}]/gu, ' ');
  t = t.replace(/[۰-۹٠-٩0-9]+/g, (m) => {
    const n = Number(toAsciiDigits(m));
    if (!Number.isFinite(n) || n > 999_999) return m;
    return intToPersianWords(n);
  });
  t = t.replace(/\s+/g, ' ').trim();
  return t;
}

/**
 * Split long text into voice-sized chunks at sentence boundaries
 * (Persian punctuation first). Pure function; never returns empty chunks.
 */
export function chunkForSpeech(text: string): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= SPEECH_CHUNK_MAX) return [clean];

  const pieces = clean.split(/(?<=[.؟!؛:,،])\s*/);
  const chunks: string[] = [];
  let current = '';
  const flush = (): void => {
    if (current.trim()) chunks.push(current.trim());
    current = '';
  };
  for (const piece of pieces) {
    let p = piece;
    // A single piece longer than the cap is hard-split at word boundaries.
    while (p.length > SPEECH_CHUNK_MAX) {
      let cut = p.lastIndexOf(' ', SPEECH_CHUNK_MAX);
      if (cut < 20) cut = SPEECH_CHUNK_MAX;
      flush();
      chunks.push(p.slice(0, cut).trim());
      p = p.slice(cut).trim();
    }
    if (current.length + p.length + 1 > SPEECH_CHUNK_MAX) flush();
    current = current ? `${current} ${p}` : p;
  }
  flush();
  return chunks;
}

/* ------------------------------------------------------------------ */
/* Voice sources                                                       */
/* ------------------------------------------------------------------ */

interface PlayableAudio {
  play(): Promise<void> | void;
  pause(): void;
  volume?: number;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

const PUTER_TTS_TIMEOUT_MS = 20_000;
/** Warm teacher-style delivery for the kid-facing OpenAI voice. */
const OPENAI_TTS_INSTRUCTIONS =
  'صدای یک معلم مهربان فارسی‌زبان برای کودک ۶ تا ۱۲ ساله؛ گرم، شمرده و واضح بخوان.';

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
let lastSpeakText = '';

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
      utter.rate = 0.95; // natural, fluent pace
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

/* ------------------------------- Puter ------------------------------- */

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
 * Speak one chunk with the Puter AI voice (OpenAI provider — intelligible
 * Persian). Resolves `true` when the chunk actually played to completion.
 */
async function speakWithPuter(chunk: string, volume: number): Promise<boolean> {
  if (puterTtsFailures >= 2 || !isOnline()) return false;
  const puter = await loadPuter();
  if (!puter) return false;
  try {
    const result = await withTimeout(
      puter.ai.txt2speech(chunk, {
        provider: 'openai',
        model: 'gpt-4o-mini-tts',
        voice: 'alloy',
        instructions: OPENAI_TTS_INSTRUCTIONS,
      }),
      PUTER_TTS_TIMEOUT_MS,
    );
    const audio = result as PlayableAudio | null;
    if (!audio || typeof audio.play !== 'function' || typeof audio.pause !== 'function') {
      throw new Error('tts-bad-audio');
    }
    if (typeof audio.volume === 'number') audio.volume = volume;

    let streamFailed = false;
    const onError = (): void => {
      streamFailed = true;
    };
    audio.addEventListener?.('error', onError);
    const ended = new Promise<void>((resolve) => {
      const onEnd = (): void => resolve();
      audio.addEventListener?.('ended', onEnd);
      // Guard: resolve even if the engine never fires «ended».
      window.setTimeout(resolve, 2000 + chunk.length * 180);
    });

    try {
      await Promise.resolve(audio.play());
    } catch (err: unknown) {
      audio.removeEventListener?.('error', onError);
      const name = (err as { name?: string } | undefined)?.name ?? '';
      if (name === 'NotAllowedError') scheduleBlockedRetry();
      return false;
    }
    audio.removeEventListener?.('error', onError);
    if (streamFailed) throw new Error('tts-stream-failed');

    currentAiAudio = audio;
    await ended;
    if (currentAiAudio === audio) currentAiAudio = null;
    puterTtsFailures = 0;
    return true;
  } catch {
    puterTtsFailures += 1;
    return false;
  }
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
    const text = lastSpeakText;
    if (text) void speakPersian(text);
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

/** Stop all Persian speech (AI audio + browser utterances) immediately. */
export function cancelPersianSpeech(): void {
  speechToken += 1;
  stopBrowserSpeech();
  stopAiAudio();
}

/**
 * Speak Persian text to the child — natural AI voice online, best browser
 * Persian voice offline. Long texts are chunked and spoken in order; a
 * newer speakPersian()/cancelPersianSpeech() call stops the previous one.
 * Resolves when playback finished (or silently when no voice is available);
 * never throws.
 */
export async function speakPersian(text: string): Promise<void> {
  if (!useAudioSettings.getState().voiceEnabled) return;
  const clean = normalizeForSpeech(text);
  if (!clean) return;
  lastSpeakText = clean;
  cancelPersianSpeech();
  const token = speechToken;
  const volume = useAudioSettings.getState().volume;
  for (const chunk of chunkForSpeech(clean)) {
    if (token !== speechToken) return;
    let spoke = await speakWithPuter(chunk, volume);
    if (token !== speechToken) return;
    if (!spoke) spoke = await speakWithBrowser(chunk, volume);
    if (!spoke) return; // no voice available — the text stays on screen
  }
}
