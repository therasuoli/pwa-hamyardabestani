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
  'تو «استاد همیار» هستی؛ معلم مهربان فارسی‌زبان برای دانش‌آموزان ۶ تا ۱۲ ساله (پایه اول تا ششم دبستان).',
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
/* Persian speech (used for AI-generated dictation words)              */
/*                                                                     */
/* Offline-first chain:                                                */
/*   1) browser speechSynthesis with a Persian voice (works offline)   */
/*   2) Puter txt2speech (online)                                      */
/*   3) silent resolve — the UI shows the word visually anyway         */
/* ------------------------------------------------------------------ */

function persianSpeechVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang?.toLowerCase().startsWith('fa')) ?? null;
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

function speakWithBrowser(text: string, rate: number): boolean {
  const voice = persianSpeechVoice();
  if (!voice) return false;
  try {
    cancelPersianSpeech();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voice.lang;
    utter.voice = voice;
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

/**
 * Speak Persian text to the child — slow and clear (rate 0.85). Resolves
 * when speech started (or silently when nothing is available); never throws.
 */
export async function speakPersian(text: string): Promise<void> {
  const clean = text.trim();
  if (clean.length === 0) return;
  if (speakWithBrowser(clean, 0.85)) return;
  // No Persian voice in the browser — try Puter TTS (online).
  const puter = await loadPuter();
  if (!puter) return;
  try {
    const result = await withTimeout(puter.ai.txt2speech(clean, 'fa-IR'), CHAT_TIMEOUT_MS);
    if (result && typeof (result as { play?: unknown }).play === 'function') {
      const audio = result as { play(): Promise<void> | void; pause(): void };
      puterAudio = audio;
      void Promise.resolve(audio.play()).catch(() => {
        puterAudio = null;
      });
    }
  } catch {
    // Persian TTS unavailable — the word is still visible on screen
  }
}
