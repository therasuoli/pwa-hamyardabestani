/**
 * AI-generated practice content — «تمرین تازه».
 *
 * The AI only ever produces new practice words; the app's bundled content
 * and the whole quiz engine stay untouched, so offline behavior is intact.
 * Everything the model returns is parsed and strictly validated (zod):
 * broken, empty or unsafe output → null → the UI falls back to the bundled
 * words with a friendly message. The model is never trusted blindly.
 * Since v1.3.0 the tutor runs on the FREE open-source Pollinations API
 * (services/ai.ts) — no Puter, no account, no balance.
 */

import { z } from 'zod';
import { chatWithTutor } from './ai';
import { speakContent } from './speech';
import { dictationAudioId, type DictationWord } from '../content/dictation';
import { COLORS } from '../content/colors-shapes';
import { fromPersianDigits, toPersianDigits } from '../utils/persian';
import type { Grade, QuizQuestion } from '../types';

const AI_WORD_SOURCE_KEY = 'hamyar.ai-dictation';

/** Difficulty of AI-generated exercises — chosen in the app UI. */
export type AiDifficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  easy: 'آسان',
  medium: 'متوسط',
  hard: 'سخت',
};

/** What the prompt tells the model about the requested level. */
const DIFFICULTY_HINTS: Record<AiDifficulty, string> = {
  easy: 'سطح آسان: سؤال‌ها و کلمه‌های ساده و پایه‌ای، اعداد کوچک، گزینه‌های متفاوت و قابل تشخیص.',
  medium: 'سطح متوسط: سطح معمول کلاس؛ گزینه‌ها نزدیک‌تر و اعداد متوسط.',
  hard: 'سطح سخت: چالشی؛ اعداد بزرگ‌تر، کلمه‌های طولانی‌تر و گزینه‌های بسیار نزدیک و وسوسه‌انگیز.',
};

const aiWordSchema = z.object({
  word: z.string().trim(),
  hint: z.string().trim(),
  distractors: z.array(z.string().trim()).max(4),
});

const aiListSchema = z.object({
  words: z.array(aiWordSchema).min(4).max(12),
});

/** Tiles are built per character — a word must be a clean letter sequence. */
function isTileableWord(word: string): boolean {
  return (
    word.length >= 2 &&
    word.length <= 10 &&
    !/[\s\u200c\u200f\u200e\u0640]/.test(word) &&
    !/[\u0021-\u007E]/.test(word) // no latin letters/punctuation
  );
}

/** Keep only single-letter distractors (they become extra tiles). */
function cleanDistractors(list: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const item of list) {
    const chars = [...item];
    if (chars.length === 1 && !/\s/.test(chars[0])) seen.add(chars[0]);
    if (seen.size >= 2) break;
  }
  return [...seen].slice(0, 2);
}

/**
 * Parse a model reply into quiz-ready dictation words. Accepts raw JSON or
 * ```json fenced``` output. Returns null when nothing usable remains.
 */
export function parseAiDictationWords(raw: string, grade: Grade): DictationWord[] | null {
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    return null;
  }
  const result = aiListSchema.safeParse(parsed);
  if (!result.success) return null;

  const words: DictationWord[] = [];
  for (const w of result.data.words) {
    if (!isTileableWord(w.word) || w.hint.length < 2) continue;
    const distractors = cleanDistractors(w.distractors);
    if (distractors.length < 2) continue;
    words.push({
      id: `ai-${grade}-${words.length + 1}-${w.word}`,
      word: w.word,
      hint: w.hint,
      grade,
      distractors,
    });
  }
  return words.length >= 4 ? words : null;
}

const DICTATION_PROMPT = (grade: Grade, count: number, difficulty: AiDifficulty = 'medium'): string =>
  [
    `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ${count} کلمه برای تمرین دیکته انتخاب کن.`,
    DIFFICULTY_HINTS[difficulty],
    'کلمه‌ها باید: فارسی روان، رایج و مناسب سن باشند؛ بدون فاصله و بدون نیم‌فاصله؛ بین ۳ تا ۸ حرف؛ املای آنها قطعی و بدون اختلافی (نه «آ» و «همزه‌ی میانه» تا حد امکان).',
    'برای هر کلمه یک راهنمای کوتاه فارسی (حداکثر ۸ کلمه) بنویس.',
    'برای هر کلمه دقیقاً ۲ «حرف مزاحم» بده: حرف‌هایی که بچه‌ها در دیکته به‌جای حرف درست اشتباه می‌نویسند (مثل ب/پ، س/ص، ز/ذ، غ/ق، ط/ت). هر حرف مزاحم فقط یک کاراکتر باشد و نباید در خود کلمه باشد.',
    'فقط و فقط JSON معتبر برگردان — بدون توضیح، بدون Markdown — با این ساختار:',
    '{"words":[{"word":"مدرسه","hint":"جای درس خواندن","distractors":["س","ز"]}]}',
  ].join('\n');

export async function generateDictationWords(
  grade: Grade,
  count = 8,
  difficulty: AiDifficulty = 'medium',
): Promise<DictationWord[] | null> {
  const reply = await chatWithTutor([{ role: 'user', content: DICTATION_PROMPT(grade, count, difficulty) }]);
  if (!reply) return null;
  return parseAiDictationWords(reply, grade);
}

/** Keep AI words for the current app session (they have no bundled audio). */
export function saveAiDictation(words: readonly DictationWord[]): void {
  try {
    sessionStorage.setItem(AI_WORD_SOURCE_KEY, JSON.stringify({ words }));
  } catch {
    // storage unavailable — the quiz falls back to bundled words
  }
}

/** Load and re-validate AI words saved earlier this session (or null). */
export function loadAiDictation(grade: Grade): DictationWord[] | null {
  try {
    const raw = sessionStorage.getItem(AI_WORD_SOURCE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const result = aiListSchema.safeParse(parsed);
    if (!result.success) return null;
    return parseAiDictationWords(JSON.stringify(result.data), grade);
  } catch {
    return null;
  }
}

/**
 * Play a dictation word through the unified speaker — AI words are spoken
 * on the fly, bundled words keep their MP3 as the offline fallback; online
 * both use the same natural AI voice as «دانشیار هوشمند».
 */
export function playDictationWord(word: DictationWord): Promise<void> {
  return speakContent(word.word, dictationAudioId(word));
}

/* ------------------------------------------------------------------ */
/* AI quizzes for EVERY section — «هوش مصنوعی در همه‌ی بخش‌ها»          */
/* ------------------------------------------------------------------ */

/**
 * Real AI-generated quiz questions for math / alphabet / reading / colors,
 * with a difficulty level chosen in the app. Same safety model as the
 * dictation words: the model is NEVER trusted — every question goes
 * through zod schemas plus semantic validators (math answers are actually
 * recomputed, alphabet answers are checked against the prompt's letter,
 * color answers are checked against the bundled color table). Broken or
 * suspect items are dropped; too few survivors → null → the UI keeps the
 * bundled quiz and shows a friendly message.
 */

export type AiQuizModule = 'math' | 'alphabet' | 'reading' | 'colors';

/**
 * Teacher-style subject grounding — injected into the prompt when the
 * question comes from the دروس page, so the model builds questions from
 * the child's REAL official textbook and grade topics (like a teacher
 * assigning homework from the class book).
 */
export interface AiSubjectContext {
  /** Subject name in Persian (e.g. «ریاضی»). */
  subjectName: string;
  /** Official ministry book title (e.g. «ریاضی (سوم)»). */
  bookTitle: string;
  /** Grade-level topics of the curriculum (see content/curriculum.ts). */
  topics: readonly string[];
}

const SUBJECT_RULES = (ctx: AiSubjectContext): string[] => [
  `این سؤال‌ها برای درس «${ctx.subjectName}» است و باید مطابق کتاب رسمی «${ctx.bookTitle}» وزارت آموزش‌وپرورش طراحی شود.`,
  `موضوع سؤال‌ها فقط از این فهرست انتخاب شود: ${ctx.topics.join('، ')}.`,
  'هر سؤال باید مثل تمرین معلم در کلاس، ساده و روشن باشد و به فصل‌های همین کتاب بچسبد.',
];

const aiQuizItemSchema = z.object({
  prompt: z.string().trim().min(3).max(160),
  display: z.string().trim().min(1).max(24).optional(),
  options: z.array(z.string().trim().min(1).max(60)).min(3).max(4),
  // No upper bound here on purpose: an item with a nonsense answerIndex is
  // DROPPED by the per-item validator instead of killing the whole reply.
  answerIndex: z.number().int().min(0),
  hint: z.string().trim().min(2).max(160),
});

const aiQuizListSchema = z.object({
  questions: z.array(aiQuizItemSchema).min(3).max(12),
});

const QUIZ_JSON_RULE =
  'فقط و فقط JSON معتبر برگردان — بدون توضیح، بدون Markdown — با این ساختار:';
const QUIZ_JSON_SHAPE =
  '{"questions":[{"prompt":"حاصل را پیدا کن","display":"۱۲ + ۷","options":["۱۹","۱۸","۲۰","۲۱"],"answerIndex":0,"hint":"دستگاه‌های یکان را جدا جمع کن"}]}';

const QUIZ_PROMPTS: Record<AiQuizModule, (grade: Grade, difficulty: AiDifficulty) => string> = {
  math: (grade, difficulty) =>
    [
      `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ۶ سؤال ریاضی چهارگزینه‌ای بساز.`,
      DIFFICULTY_HINTS[difficulty],
      'هر سؤال: یک عبارت حسابی (جمع، تفریق، ضرب یا تقسیم) در فیلد display با ارقام فارسی مثل «۱۲ + ۷» (حداکثر تا ۱۰۰ برای جمع/تفریق و ضرب جدولی تا ۹×۹؛ تقسیم بدون باقی‌مانده).',
      'options دقیقاً ۴ عدد فارسی باشد که یکی درست و بقیه نزدیک اما غلط باشند؛ answerIndex شماره گزینه درست از صفر.',
      'prompt کوتاه فارسی مثل «حاصل را پیدا کن»؛ hint یک راهنمای کوتاه محاسبه.',
      QUIZ_JSON_RULE,
      QUIZ_JSON_SHAPE,
    ].join('\n'),
  alphabet: (grade, difficulty) =>
    [
      `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ۶ سؤال الفبای فارسی چهارگزینه‌ای بساز.`,
      DIFFICULTY_HINTS[difficulty],
      'هر سؤال از این شکل باشد: «کدام کلمه با حرف «X» شروع می‌شود؟» که X یکی از ۳۲ حرف الفباست و داخل گیلومه باشد.',
      'options دقیقاً ۴ کلمه فارسی بدون فاصله باشد؛ فقط کلمه‌ی گزینه‌ی درست با حرف X شروع شود و بقیه نه؛ answerIndex شماره گزینه درست از صفر.',
      'کلمه‌ها رایج و مناسب کودک باشند؛ hint یک سرنخ کوتاه.',
      QUIZ_JSON_RULE,
      '{"questions":[{"prompt":"کدام کلمه با حرف «ب» شروع می‌شود؟","options":["باران","سیب","درخت","گل"],"answerIndex":0,"hint":"اولین حرف را ببین"}]}',
    ].join('\n'),
  reading: (grade, difficulty) =>
    [
      `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ۶ سؤال «حرف گم‌شده» چهارگزینه‌ای بساز.`,
      DIFFICULTY_HINTS[difficulty],
      'هر سؤال: display یک کلمه فارسی بدون فاصله است که دقیقاً یک حرفش با «_» حذف شده (مثل «کت_ب»؛ فقط کلمه، بدون توضیح).',
      'options دقیقاً ۴ حرف فارسی تکی باشد که یکی جای خالی را درست پر می‌کند؛ answerIndex شماره آن از صفر.',
      'prompt «حرف گم‌شده‌ی این کلمه کدام است؟» و hint یک سرنخ کوتاه درباره معنی کلمه.',
      QUIZ_JSON_RULE,
      '{"questions":[{"prompt":"حرف گم‌شده‌ی این کلمه کدام است؟","display":"کت_ب","options":["ا","ی","و","م"],"answerIndex":0,"hint":"جایی که کتاب را می‌خوانیم"}]}',
    ].join('\n'),
  colors: (grade, difficulty) =>
    [
      `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ۶ سؤال رنگ چهارگزینه‌ای بساز.`,
      DIFFICULTY_HINTS[difficulty],
      `تنها از این ۱۰ رنگ استفاده کن (نام دقیق فارسی): ${COLORS.map((c) => c.name).join('، ')}.`,
      'هر سؤال: prompt «کدام گزینه رنگ «X» است؟» که X نام دقیق یکی از همین ۱۰ رنگ داخل گیلومه است.',
      'options دقیقاً ۴ نام از همین فهرست باشد که یکی X است؛ answerIndex شماره آن از صفر.',
      'hint یک چیز آشنا با آن رنگ (مثل «رنگ سیب قرمز»).',
      QUIZ_JSON_RULE,
      '{"questions":[{"prompt":"کدام گزینه رنگ «قرمز» است؟","options":["آبی","قرمز","سبز","زرد"],"answerIndex":1,"hint":"رنگ سیب قرمز"}]}',
    ].join('\n'),
};

/** Latin digits → Persian digits (the app displays Persian everywhere). */
function persianDigitsOnly(s: string): string {
  return toPersianDigits(s);
}

const MATH_OPERATORS = ['+', '-', '×', '÷'] as const;

/** Parse «۱۲ + ۷» (Persian or Latin digits, × or x or * for multiply). */
function parseMathExpression(display: string): { a: number; b: number; op: string; result: number } | null {
  const m = display.match(/^\s*([۰-۹0-9]+)\s*([+\-*x×÷])\s*([۰-۹0-9]+)\s*$/);
  if (!m) return null;
  const a = fromPersianDigits(m[1]);
  const b = fromPersianDigits(m[3]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  let result: number;
  switch (m[2]) {
    case '+': result = a + b; break;
    case '-': result = a - b; break;
    case '×': case 'x': case '*': result = a * b; break;
    case '÷': result = b === 0 || a % b !== 0 ? NaN : a / b; break;
    default: return null;
  }
  if (!Number.isFinite(result) || result < 0) return null;
  return { a, b, op: m[2] === '*' ? '×' : m[2] === 'x' ? '×' : m[2], result };
}

function mathSkill(op: string): string {
  if (op === '+') return 'addition';
  if (op === '-') return 'subtraction';
  if (op === '×') return 'multiplication';
  return 'division';
}

/** Distinct options, guaranteed valid answer index, normalized digits. */
function dedupeOptions(options: string[]): string[] | null {
  const seen = new Set<string>();
  for (const o of options) {
    if (seen.has(o)) return null;
    seen.add(o);
  }
  return options;
}

/**
 * Validate + convert one parsed model item into a quiz question, or null
 * when it fails the module's semantic checks.
 */
function buildQuizQuestion(
  module: AiQuizModule,
  difficulty: AiDifficulty,
  index: number,
  item: z.infer<typeof aiQuizItemSchema>,
): QuizQuestion | null {
  const { prompt, display, options: rawOptions, answerIndex, hint } = item;
  if (answerIndex >= rawOptions.length) return null;
  const options = dedupeOptions(rawOptions);
  if (!options) return null;
  const id = `ai-${module}-${difficulty}-${index + 1}`;

  if (module === 'math') {
    if (!display) return null;
    const parsed = parseMathExpression(persianDigitsOnly(display));
    if (!parsed) return null;
    // Recompute the answer — the model's claimed answerIndex must match.
    const correctValue = toPersianDigits(parsed.result);
    if (options[answerIndex] !== correctValue) return null;
    for (const o of options) {
      if (!/^[۰-۹]+$/.test(o)) return null; // every option must be a number
    }
    return {
      id,
      skill: mathSkill(parsed.op),
      prompt,
      promptKind: 'expression',
      display: `${persianDigitsOnly(String(parsed.a))} ${parsed.op} ${persianDigitsOnly(String(parsed.b))}`,
      options,
      answerIndex,
      hint,
      speakText: `${prompt} ${display}. گزینه‌ها: ${options.join('، ')}`,
    };
  }

  if (module === 'alphabet') {
    const match = prompt.match(/حرف\s*«([^»]{1})»/);
    if (!match) return null;
    const letter = match[1];
    if (!/[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]/.test(letter)) return null;
    // only the correct option may start with the letter
    for (let i = 0; i < options.length; i += 1) {
      if (options[i].startsWith(letter) !== (i === answerIndex)) return null;
    }
    return {
      id,
      skill: 'ai-letters',
      prompt,
      promptKind: 'text',
      options,
      answerIndex,
      hint,
      speakText: `${prompt} گزینه‌ها: ${options.join('، ')}`,
    };
  }

  if (module === 'reading') {
    if (!display) return null;
    // exactly one blank, and filling it with the answer yields a clean word
    const blanks = [...display].filter((ch) => ch === '_').length;
    if (blanks !== 1) return null;
    const restored = display.replace('_', options[answerIndex]);
    if (restored.length < 2 || restored.length > 10 || !/^[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]+$/.test(restored)) {
      return null;
    }
    for (const o of options) {
      if (![...o].every((ch) => /[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]/.test(ch))) return null;
    }
    return {
      id,
      skill: 'ai-reading',
      prompt,
      promptKind: 'word',
      display,
      options,
      answerIndex,
      hint,
      speakText: `${prompt} کلمه: ${display.replace('_', 'خالی')}. گزینه‌ها: ${options.join('، ')}`,
    };
  }

  // colors — checked against the bundled color table
  const colorMatch = prompt.match(/رنگ\s*«([^»]{1,10})»/);
  if (!colorMatch) return null;
  const target = COLORS.find((c) => c.name === colorMatch[1]);
  if (!target) return null;
  if (options[answerIndex] !== target.name) return null;
  for (const o of options) {
    if (!COLORS.some((c) => c.name === o)) return null; // every option must be a real color name
  }
  return {
    id,
    skill: 'ai-colors',
    prompt,
    promptKind: 'text',
    options,
    answerIndex,
    optionKind: 'color',
    optionMedia: options.map((o) => COLORS.find((c) => c.name === o)?.hex ?? '#ffffff'),
    hint,
    speakText: `${prompt} گزینه‌ها: ${options.join('، ')}`,
  };
}

/** Extract the first JSON object from a (possibly fenced) model reply. */
function extractJsonObject(raw: string): unknown | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

/**
 * Pure model-reply parser: zod-parse + per-module semantic validation.
 * Returns null when the reply is unusable or too few questions survive.
 * Exported for tests — the same path the network call uses.
 */
export function parseAiQuizReply(
  module: AiQuizModule,
  difficulty: AiDifficulty,
  raw: string,
  count = 6,
): QuizQuestion[] | null {
  const parsed = aiQuizListSchema.safeParse(extractJsonObject(raw));
  if (!parsed.success) return null;

  const questions: QuizQuestion[] = [];
  let skipped = 0;
  for (const item of parsed.data.questions) {
    const q = buildQuizQuestion(module, difficulty, questions.length + skipped, item);
    if (q) questions.push(q);
    else skipped += 1;
    if (questions.length >= count) break;
  }
  return questions.length >= 3 ? questions.slice(0, count) : null;
}

/**
 * Generate one AI quiz for a section at the chosen difficulty. Resolves
 * null on any failure (offline, model error, insufficient valid items) —
 * the UI then keeps the bundled quiz. Never throws.
 * When `subject` is given, the questions are grounded in the child's
 * official textbook and grade topics (teacher-style «از کتاب بپرس»).
 */
export async function generateAiQuiz(
  module: AiQuizModule,
  grade: Grade,
  difficulty: AiDifficulty,
  count = 6,
  subject?: AiSubjectContext,
): Promise<QuizQuestion[] | null> {
  const base = QUIZ_PROMPTS[module](grade, difficulty);
  const lines = subject ? [...base.split('\n'), ...SUBJECT_RULES(subject)] : base.split('\n');
  const reply = await chatWithTutor([{ role: 'user', content: lines.join('\n') }]);
  if (!reply) return null;
  return parseAiQuizReply(module, difficulty, reply, count);
}

/* ------------------------------------------------------------------ */
/* The daily teacher message — «پیام امروز دانشیار»                     */
/* ------------------------------------------------------------------ */

/**
 * One short, warm teacher message per day for the smart hero: greets the
 * child, mentions TODAY's subjects (from the class schedule) and suggests
 * what to practice. Real AI via Puter, validated and cached per day in
 * sessionStorage; offline or on failure the hero falls back to a bundled
 * tip — never invented, never blocking.
 */

const TIP_SCHEMA = z.object({ tip: z.string().trim().min(20).max(220) });

const TIP_PROMPT = (grade: Grade, subjects: readonly string[]): string =>
  [
    `تو یک معلم مهربان پایه ${grade} دبستان هستی و برای دانش‌آموز پیام روزانه می‌نویسی.`,
    `درس‌های امروز او: ${subjects.length > 0 ? subjects.join('، ') : 'برنامه‌ی آزاد'}.`,
    'یک پیام کوتاه فارسی (حداکثر دو جمله) بنویس: با سلام شروع کن، یکی از درس‌های امروز را نام ببر و یک تمرین یا نکته‌ی کوچک از همان درس پیشنهاد بده. بدون لحن رسمی، پر انرژی و کودکانه.',
    'فقط و فقط JSON معتبر برگردان — بدون توضیح و بدون Markdown — با این ساختار:',
    '{"tip":"سلام سارا جان! امروز ریاضی داری؛ ده تا جمع ساده با خودت تمرین کن و ستاره بگیر."}',
  ].join('\n');

/** Pure parser for the tip reply (unit-tested). Null when unusable. */
export function parseAiTip(raw: string): string | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = TIP_SCHEMA.safeParse(JSON.parse(match[0]));
    return parsed.success ? parsed.data.tip : null;
  } catch {
    return null;
  }
}

const TIP_CACHE_KEY = 'hamyar.ai-tip';
const FALLBACK_TIPS: readonly string[] = [
  'روزی ۱۰ تا ۱۵ دقیقه تمرین کافی است — امروز چه درسی داری؟',
  'با لحن خوب بخوان و بعد خودت برای کسی تعریف کن!',
  'قبل از املا، کلمه‌ها را یک بار بلند بنویس — مغزت آن‌ها را بهتر یاد می‌گیرد.',
  'از ریاضی شروع کن، بعد یک بازی کوچک برای خودت بگذار!',
];

function loadCachedTip(key: string): string | null {
  try {
    const raw = sessionStorage.getItem(TIP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { key?: string; tip?: string };
    return parsed.key === key && typeof parsed.tip === 'string' && parsed.tip.length > 0 ? parsed.tip : null;
  } catch {
    return null;
  }
}

function saveCachedTip(key: string, tip: string): void {
  try {
    sessionStorage.setItem(TIP_CACHE_KEY, JSON.stringify({ key, tip }));
  } catch {
    // storage unavailable — the tip is fetched again next time
  }
}

/**
 * Today's teacher message: cached for the whole day, AI-generated when
 * online, a bundled honest fallback otherwise. Never throws, never null —
 * the hero always has something true and useful to show.
 */
export async function getDailyTeacherTip(
  grade: Grade,
  subjects: readonly string[],
  todayKey: string,
): Promise<{ tip: string; fromAi: boolean }> {
  const cached = loadCachedTip(todayKey);
  if (cached) return { tip: cached, fromAi: true };
  const reply = await chatWithTutor([{ role: 'user', content: TIP_PROMPT(grade, subjects) }]);
  const tip = reply ? parseAiTip(reply) : null;
  if (tip) {
    saveCachedTip(todayKey, tip);
    return { tip, fromAi: true };
  }
  const index = Math.abs([...todayKey].reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % FALLBACK_TIPS.length;
  return { tip: FALLBACK_TIPS[index], fromAi: false };
}
