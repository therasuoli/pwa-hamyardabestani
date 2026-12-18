/**
 * Puter.js integration — the app's optional AI layer («هوش مصنوعی»).
 *
 * Puter.js (https://js.puter.com/v2/) provides free AI calls from the
 * browser WITHOUT any API key (its "user pays" model). This app stays
 * offline-first: every feature built on this service degrades gracefully
 * to a friendly Persian message when the device is offline, the CDN is
 * unreachable, or the call fails. Nothing here is on the critical path of
 * the bundled, offline content.
 *
 * Security & privacy notes (keep them true):
 * - The script is loaded lazily, only when an AI feature is actually used.
 * - Only the text the user (child/parent) types into the assistant, or the
 *   explicit «generate practice» prompts, leave the device — never student
 *   profiles, progress data, or identifiers.
 * - The namespace is typed narrowly; no `any` is allowed in this codebase.
 */

const PUTER_SCRIPT_SRC = 'https://js.puter.com/v2/';
const LOAD_TIMEOUT_MS = 12_000;
const CHAT_TIMEOUT_MS = 30_000;

export interface PuterChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Minimal surface of the Puter namespace we rely on. Kept argument-typed as
 * `unknown[]` on purpose: upstream signatures change frequently; we narrow
 * the RESPONSES strictly instead of trusting inputs.
 */
interface PuterNamespace {
  ai: {
    chat(...args: unknown[]): Promise<unknown>;
    txt2speech(...args: unknown[]): Promise<unknown>;
  };
}

function getGlobalPuter(): PuterNamespace | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { puter?: PuterNamespace }).puter;
  if (candidate && typeof candidate.ai?.chat === 'function' && typeof candidate.ai?.txt2speech === 'function') {
    return candidate;
  }
  return null;
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

let loadPromise: Promise<PuterNamespace | null> | null = null;

/**
 * Load (once) the Puter script and resolve the namespace, or `null` when
 * offline / blocked / timed out. Never throws.
 */
export function loadPuter(): Promise<PuterNamespace | null> {
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve) => {
    if (typeof document === 'undefined' || !isOnline()) {
      resolve(null);
      return;
    }
    const existing = getGlobalPuter();
    if (existing) {
      resolve(existing);
      return;
    }
    const script = document.createElement('script');
    script.src = PUTER_SCRIPT_SRC;
    script.async = true;
    const timer = window.setTimeout(() => resolve(null), LOAD_TIMEOUT_MS);
    script.onload = () => {
      window.clearTimeout(timer);
      resolve(getGlobalPuter());
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loadPromise;
}

/**
 * Normalize a Puter chat response into plain text. `message.content` may be
 * a string or an array of content blocks ({ type: 'text', text }). Returns
 * null when the shape is unrecognized or the text is empty.
 */
export function normalizeChatText(response: unknown): string | null {
  if (response === null || response === undefined || typeof response !== 'object') return null;
  const message = (response as { message?: unknown }).message;
  if (message === null || message === undefined || typeof message !== 'object') return null;
  const content = (message as { content?: unknown }).content;

  let text: string | null = null;
  if (typeof content === 'string') {
    text = content;
  } else if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const block of content) {
      if (typeof block === 'string') {
        parts.push(block);
      } else if (block !== null && block !== undefined && typeof block === 'object') {
        const b = block as { type?: unknown; text?: unknown };
        if (typeof b.text === 'string' && (!('type' in b) || b.type === 'text')) {
          parts.push(b.text);
        }
      }
    }
    text = parts.join('');
  }
  const trimmed = text?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

const TUTOR_SYSTEM_PROMPT = [
  'تو «دانشیار همیار» هستی؛ معلم مهربان فارسی‌زبان برای دانش‌آموزان ۶ تا ۱۲ ساله (پایه اول تا ششم دبستان).',
  'همیشه با فارسی ساده، کوتاه و گرم جواب بده (حداکثر ۴ جمله). جمله‌ها را کوتاه نگه دار تا بچه‌ها بخوانند.',
  'فقط موضوع‌های آموزشی و مناسب کودک: درس، الفبا، ریاضی، طبیعت، داستان کوتاه، معما و پرسش‌های کنجکاوانه.',
  'اگر پرسش نامناسب یا غیرآموزشی بود، مهربانانه بگو «این موضوع درسی نیست، بیا درباره‌ی درس حرف بزنیم».',
  'هیچ اطلاعات شخصی از کودک نخواه و اسمش را نپرس. وعده‌ی خرید یا برنامه‌ی دیگر نده.',
].join(' ');

/** Run one tutor chat turn; returns null on any failure (never throws). */
export async function chatWithTutor(history: readonly PuterChatMessage[]): Promise<string | null> {
  if (!isOnline()) return null;
  const puter = await loadPuter();
  if (!puter) return null;
  try {
    const messages = [{ role: 'system', content: TUTOR_SYSTEM_PROMPT }, ...history].slice(-13);
    const response = await withTimeout(puter.ai.chat(messages as unknown), CHAT_TIMEOUT_MS);
    return normalizeChatText(response);
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('ai-timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error('ai-failed'));
      },
    );
  });
}

/* ------------------------------------------------------------------ */
/* Persian speech — natural and fluent (AI voice)                       */
/*                                                                       */
/* Used for AI content: assistant replies and AI-generated dictation     */
/* words. Order of preference:                                           */
/*   1) Puter AI TTS (online, neural voice) — playback is verified:      */
/*      if the audio stream fails to start we fall through instead of    */
/*      staying silent.                                                  */
/*   2) browser speechSynthesis with the best-ranked Persian voice,      */
/*      tuned to a natural, fluent pace (works offline).                 */
/*   3) silent resolve — the text is always visible on screen.           */
/* ------------------------------------------------------------------ */

/**
 * Minimal shape of the audio element returned by Puter TTS (documented as
 * an HTMLAudioElement; narrowed strictly — no `any`).
 */
interface PlayableAudio {
  play(): Promise<void> | void;
  pause(): void;
  addEventListener?(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
}

/** Best Persian voice for the browser, ranked for quality. */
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
  if (name.includes('dariush') || name.includes('persian') || voice.name.includes('فارسی')) score += 2;
  if (voice.localService) score += 1;
  return score;
}

function persianSpeechVoice(): SpeechSynthesisVoice | null {
  return rankedPersianVoices()[0] ?? null;
}

/** True when the device can speak Persian right now (browser or Puter). */
export function canSpeakPersian(): boolean {
  return persianSpeechVoice() !== null || isOnline();
}

/** Stop any Persian speech started by speakPersian(). */
export function cancelPersianSpeech(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch {
    // best-effort
  }
  if (puterAudio) {
    try {
      puterAudio.pause();
    } catch {
      // already stopped
    }
    puterAudio = null;
  }
}

let puterAudio: { pause(): void } | null = null;

function speakWithBrowser(text: string): boolean {
  const voice = persianSpeechVoice();
  if (!voice) return false;
  try {
    cancelPersianSpeech();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voice.lang;
    utter.voice = voice;
    utter.rate = 0.95; // natural, fluent pace (was 0.85 — draggy and robotic)
    utter.pitch = 1;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/**
 * Speak with the Puter AI voice. Returns true only when playback actually
 * started (a rejected play() or a broken stream returns false so the
 * caller can fall back to the browser voice). Never throws.
 */
async function speakWithPuter(text: string): Promise<boolean> {
  const puter = await loadPuter();
  if (!puter) return false;
  try {
    const result = await withTimeout(puter.ai.txt2speech(text, 'fa-IR'), CHAT_TIMEOUT_MS);
    const audio = result as PlayableAudio | null;
    if (!audio || typeof audio.play !== 'function' || typeof audio.pause !== 'function') return false;
    let streamFailed = false;
    const onError = (): void => {
      streamFailed = true;
    };
    audio.addEventListener?.('error', onError);
    try {
      await Promise.resolve(audio.play());
    } catch {
      audio.removeEventListener?.('error', onError);
      return false;
    }
    audio.removeEventListener?.('error', onError);
    if (streamFailed) return false;
    puterAudio = audio;
    return true;
  } catch {
    return false;
  }
}

/**
 * Speak Persian text to the child — the natural AI voice first (online),
 * then the best browser Persian voice (offline). Some browsers fill their
 * voice list asynchronously, so the browser path retries once after a
 * short delay. Resolves when speech started (or silently when nothing is
 * available); never throws.
 */
export async function speakPersian(text: string): Promise<void> {
  const clean = text.trim();
  if (clean.length === 0) return;
  cancelPersianSpeech();
  // 1) Natural AI voice (verified playback).
  if (await speakWithPuter(clean)) return;
  // 2) Browser Persian voice — one delayed retry for async voice loading.
  if (speakWithBrowser(clean)) return;
  await new Promise((resolve) => setTimeout(resolve, 300));
  speakWithBrowser(clean);
}
