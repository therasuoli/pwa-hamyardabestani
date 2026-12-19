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

/* ------------------------------------------------------------------ */
/* AI failure classification — «اعتبار Puter»                          */
/*                                                                     */
/* Puter works on a "user pays" model: when the account balance runs   */
/* out, calls start failing with a low-balance error. The app must     */
/* (1) detect that, (2) stop burning attempts on every tap, and        */
/* (3) tell the parent the truth in Persian instead of failing         */
/* silently forever.                                                   */
/* ------------------------------------------------------------------ */

export type AiFailureKind = 'balance' | 'auth' | 'network' | 'unknown';

let lastAiFailure: AiFailureKind | null = null;
/** Set once Puter refuses service (low balance / auth) — fail fast after. */
let aiQuotaBlocked = false;

/** True when Puter refused service (e.g. low balance) and calls are paused. */
export function isAiQuotaBlocked(): boolean {
  return aiQuotaBlocked;
}

/** The reason of the most recent AI failure (null while everything works). */
export function lastAiFailureKind(): AiFailureKind | null {
  return lastAiFailure;
}

/**
 * Manual «تلاش دوباره» clears the block, so a topped-up Puter account
 * works again without reloading the app.
 */
export function resetAiQuotaBlock(): void {
  aiQuotaBlocked = false;
  lastAiFailure = null;
}

/** Flatten any thrown/rejected value into searchable text (no `any`). */
function errorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return `${error.name} ${error.message}`;
  if (error !== null && typeof error === 'object') {
    try {
      return JSON.stringify(error);
    } catch {
      return '';
    }
  }
  return '';
}

/** Classify a Puter failure into a small, user-presentable set. */
export function classifyAiFailure(error: unknown): AiFailureKind {
  const text = errorText(error).toLowerCase();
  if (/balance|credit|payment|insufficient|quota|usage.?limit|402|exhausted/.test(text)) return 'balance';
  if (/auth|permission|forbidden|unauthorized|401|403/.test(text)) return 'auth';
  if (/network|fetch|timeout|offline|aborted/.test(text)) return 'network';
  return 'unknown';
}

function noteFailure(error: unknown): AiFailureKind {
  const kind = classifyAiFailure(error);
  lastAiFailure = kind;
  if (kind === 'balance' || kind === 'auth') aiQuotaBlocked = true;
  return kind;
}

let loadPromise: Promise<PuterNamespace | null> | null = null;

/**
 * Load (once) the Puter script and resolve the namespace, or `null` when
 * offline / blocked / timed out. Never throws.
 */
export function loadPuter(): Promise<PuterNamespace | null> {
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve) => {
    // Unit tests must never touch the network — the AI layer is simply
    // "unavailable" there, so every feature exercises its offline path.
    if (import.meta.env?.MODE === 'test') {
      resolve(null);
      return;
    }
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

/**
 * Run one tutor chat turn; returns null on any failure (never throws).
 * When Puter already refused service (low balance / auth), this fails
 * fast WITHOUT another paid attempt — the local content takes over.
 */
export async function chatWithTutor(history: readonly PuterChatMessage[]): Promise<string | null> {
  if (!isOnline() || aiQuotaBlocked) return null;
  const puter = await loadPuter();
  if (!puter) return null;
  try {
    const messages = [{ role: 'system', content: TUTOR_SYSTEM_PROMPT }, ...history].slice(-13);
    const response = await withTimeout(puter.ai.chat(messages as unknown), CHAT_TIMEOUT_MS);
    const text = normalizeChatText(response);
    if (!text) {
      // A structured error reply (success:false …) is still a failure.
      noteFailure(response ?? 'empty-reply');
      return null;
    }
    lastAiFailure = null;
    return text;
  } catch (error) {
    noteFailure(error);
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
/* Persian speech has moved to ./speech.ts («صدای هوشمند»).             */
/* The default Puter TTS engine (AWS Polly) has no Persian voice, so    */
/* speaking Persian through it produced garbled audio; speech.ts now    */
/* uses an intelligible provider instead, with the browser voice as     */
/* the offline fallback.                                                */
/* ------------------------------------------------------------------ */
