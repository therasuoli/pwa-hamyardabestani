/**
 * «دانشیار» AI layer — the app's optional AI layer, now 100% FREE & open (v1.3.0).
 *
 * Until v1.2.0 the tutor ran on Puter.js ("user pays") — the account ran
 * out of credit («low balance») and the AI features stopped working. This
 * module replaces Puter entirely with an open-source, free-first stack:
 *
 * - **Pollinations** (https://pollinations.ai — an open-source AI platform)
 *   serves the tutor chat with the free, key-less `openai-fast` model.
 *   The anonymous tier allows one reply every 45 seconds per network, so
 *   this module rate-gates ITSELF instead of burning failed requests:
 *   the caller gets an instant, friendly «rate» failure and the UI shows
 *   a countdown. A FREE key from https://enter.pollinations.ai removes
 *   the limit — parents can paste it in تنظیمات (stored on-device only).
 *
 * Cost policy: NOTHING here can ever cost money. There is no paid
 * provider left in the codebase — NVIDIA NIM was evaluated as the parent
 * asked (open Nemotron models, free tier) but its API does not send CORS
 * headers, so a static GitHub Pages app cannot call it; documented in
 * docs/ and THIRD_PARTY_NOTICES.md.
 *
 * Offline-first stays intact: every feature built on this service
 * degrades gracefully to bundled content when offline or failing.
 * Only the text the user types into the assistant, or the explicit
 * «generate practice» prompts, leave the device — never student
 * profiles, progress data, or identifiers.
 */

const AI_TEXT_ENDPOINT = 'https://text.pollinations.ai/';
const AI_MODEL = 'openai-fast';
/** Anonymous Pollinations tier: one reply per 45s per network. */
export const FREE_INTERVAL_MS = 45_000;
const CHAT_TIMEOUT_MS = 30_000;
const KEY_STORAGE_KEY = 'hamyar.ai-key';

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/* ------------------------------------------------------------------ */
/* Optional free key (enter.pollinations.ai) — device-local only       */
/* ------------------------------------------------------------------ */

/** The parent-pasted Pollinations key (empty = free anonymous tier). */
export function getAiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

/** Store or clear the optional Pollinations key (device-local only). */
export function setAiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) localStorage.setItem(KEY_STORAGE_KEY, trimmed);
    else localStorage.removeItem(KEY_STORAGE_KEY);
  } catch {
    // storage unavailable — the key simply is not persisted
  }
}

/* ------------------------------------------------------------------ */
/* Failure classification — «سرویس رایگان شلوغ است»                     */
/*                                                                     */
/* The anonymous tier rate-limits per network. The app must (1) detect */
/* that instantly, (2) not spam the endpoint, and (3) tell the parent  */
/* the truth in Persian instead of failing silently forever.           */
/* ------------------------------------------------------------------ */

export type AiFailureKind = 'rate' | 'auth' | 'network' | 'unknown';

let lastAiFailure: AiFailureKind | null = null;
/** Set once the service refuses auth (bad key) — fail fast after. */
let aiRefused = false;
/** Timestamp of the last SUCCESSFUL anonymous call (rate gate). */
let lastCallAt = 0;

/** True when the service refused (invalid key) and calls are paused. */
export function isAiQuotaBlocked(): boolean {
  return aiRefused;
}

/** The reason of the most recent AI failure (null while everything works). */
export function lastAiFailureKind(): AiFailureKind | null {
  return lastAiFailure;
}

/** Seconds to wait before the next FREE (key-less) call is allowed. */
export function secondsUntilNextFreeCall(): number {
  if (getAiKey()) return 0;
  const elapsed = Date.now() - lastCallAt;
  return elapsed >= FREE_INTERVAL_MS ? 0 : Math.ceil((FREE_INTERVAL_MS - elapsed) / 1000);
}

/**
 * Manual «تلاش دوباره» clears the block, so a fixed key (or a passed
 * cooldown) works again without reloading the app.
 */
export function resetAiQuotaBlock(): void {
  aiRefused = false;
  lastAiFailure = null;
}

/** Test-only: reset every module-internal (rate gate, failures, key). */
export function _resetAiStateForTests(): void {
  lastAiFailure = null;
  aiRefused = false;
  lastCallAt = 0;
  setAiKey('');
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

/** Classify a failure (status code + message text) into a user-presentable set. */
export function classifyAiFailure(status: number | null, message: unknown): AiFailureKind {
  const text = errorText(message).toLowerCase();
  if (status === 429 || status === 402 || /rate|limit|retry|too many|free limit/.test(text)) return 'rate';
  if (status === 401 || status === 403 || /auth|permission|forbidden|unauthorized|api.?key/.test(text)) return 'auth';
  if (/network|fetch|timeout|offline|aborted/.test(text)) return 'network';
  return 'unknown';
}

function noteFailure(kind: AiFailureKind): void {
  lastAiFailure = kind;
  if (kind === 'auth') aiRefused = true;
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/* ------------------------------------------------------------------ */
/* Response parsing                                                    */
/* ------------------------------------------------------------------ */

/**
 * Pollinations' simple POST endpoint answers with plain text. Some
 * deployments answer with an OpenAI-shaped JSON body — accept both.
 * Returns null when nothing usable remains.
 */
export function parseChatText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === 'object') {
        const choices = (parsed as { choices?: unknown }).choices;
        if (Array.isArray(choices) && choices.length > 0) {
          const first = choices[0] as { message?: { content?: unknown } };
          const content = first?.message?.content;
          if (typeof content === 'string' && content.trim()) return content.trim();
        }
        const error = (parsed as { error?: unknown }).error;
        if (error !== undefined && error !== null) return null; // structured error
      }
    } catch {
      // not JSON after all — fall through to plain text
    }
  }
  return trimmed;
}

export const TUTOR_SYSTEM_PROMPT = [
  'تو «دانشیار همیار» هستی؛ معلم مهربان فارسی‌زبان برای دانش‌آموزان ۶ تا ۱۲ ساله (پایه اول تا ششم دبستان).',
  'همیشه با فارسی ساده، کوتاه و گرم جواب بده (حداکثر ۴ جمله). جمله‌ها را کوتاه نگه دار تا بچه‌ها بخوانند.',
  'فقط موضوع‌های آموزشی و مناسب کودک: درس، الفبا، ریاضی، طبیعت، داستان کوتاه، معما و پرسش‌های کنجکاوانه.',
  'اگر پرسش نامناسب یا غیرآموزشی بود، مهربانانه بگو «این موضوع درسی نیست، بیا درباره‌ی درس حرف بزنیم».',
  'هیچ اطلاعات شخصی از کودک نخواه و اسمش را نپرس. وعده‌ی خرید یا برنامه‌ی دیگر نده.',
].join(' ');

/**
 * Optional knobs for one tutor turn. `systemSuffix` appends grounding —
 * e.g. the retrieved textbook context (services/tutor-rag.ts) — to the
 * kid-safe system prompt, without changing the safety rules.
 */
export interface ChatTutorOptions {
  systemSuffix?: string;
}

/**
 * Run one tutor chat turn; returns null on any failure (never throws).
 * The free tier is self-gated: without a key, a call within 45s of the
 * previous one fails fast with kind «rate» — no request is sent at all,
 * so the shared school network never burns its single slot.
 */
export async function chatWithTutor(
  history: readonly AiChatMessage[],
  options?: ChatTutorOptions,
): Promise<string | null> {
  if (!isOnline()) {
    lastAiFailure = 'network';
    return null;
  }
  if (aiRefused) return null;

  const key = getAiKey();
  if (!key) {
    const wait = secondsUntilNextFreeCall();
    if (wait > 0) {
      lastAiFailure = 'rate';
      return null;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (key) headers.Authorization = `Bearer ${key}`;
    const system = options?.systemSuffix
      ? `${TUTOR_SYSTEM_PROMPT} ${options.systemSuffix}`
      : TUTOR_SYSTEM_PROMPT;
    const messages = [{ role: 'system', content: system }, ...history].slice(-13);
    const response = await fetch(AI_TEXT_ENDPOINT, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: AI_MODEL,
        messages,
        referrer: 'hamyar-dabestani',
        private: true,
      }),
    });
    clearTimeout(timer);

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      noteFailure(classifyAiFailure(response.status, body));
      return null;
    }

    const text = parseChatText(await response.text());
    if (!text) {
      noteFailure('unknown');
      return null;
    }
    lastCallAt = Date.now();
    lastAiFailure = null;
    return text;
  } catch (error) {
    clearTimeout(timer);
    noteFailure(classifyAiFailure(null, error));
    return null;
  }
}
