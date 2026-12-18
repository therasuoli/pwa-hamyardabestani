/**
 * AI-generated practice content (Puter) — «تمرین تازه».
 *
 * The AI only ever produces new practice words; the app's bundled content
 * and the whole quiz engine stay untouched, so offline behavior is intact.
 * Everything the model returns is parsed and strictly validated (zod):
 * broken, empty or unsafe output → null → the UI falls back to the bundled
 * words with a friendly message. The model is never trusted blindly.
 */

import { z } from 'zod';
import { chatWithTutor } from './puter';
import { speakPersian } from './speech';
import { playId } from './audio';
import { dictationAudioId, type DictationWord } from '../content/dictation';
import type { Grade } from '../types';

const AI_WORD_SOURCE_KEY = 'hamyar.ai-dictation';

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

const DICTATION_PROMPT = (grade: Grade, count: number): string =>
  [
    `برای دانش‌آموز پایه ${grade} دبستان ایران، دقیقاً ${count} کلمه برای تمرین دیکته انتخاب کن.`,
    'کلمه‌ها باید: فارسی روان، رایج و مناسب سن باشند؛ بدون فاصله و بدون نیم‌فاصله؛ بین ۳ تا ۸ حرف؛ املای آنها قطعی و بدون اختلافی (نه «آ» و «همزه‌ی میانه» تا حد امکان).',
    'برای هر کلمه یک راهنمای کوتاه فارسی (حداکثر ۸ کلمه) بنویس.',
    'برای هر کلمه دقیقاً ۲ «حرف مزاحم» بده: حرف‌هایی که بچه‌ها در دیکته به‌جای حرف درست اشتباه می‌نویسند (مثل ب/پ، س/ص، ز/ذ، غ/ق، ط/ت). هر حرف مزاحم فقط یک کاراکتر باشد و نباید در خود کلمه باشد.',
    'فقط و فقط JSON معتبر برگردان — بدون توضیح، بدون Markdown — با این ساختار:',
    '{"words":[{"word":"مدرسه","hint":"جای درس خواندن","distractors":["س","ز"]}]}',
  ].join('\n');

export async function generateDictationWords(grade: Grade, count = 8): Promise<DictationWord[] | null> {
  const reply = await chatWithTutor([{ role: 'user', content: DICTATION_PROMPT(grade, count) }]);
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

/** AI words have no bundled MP3 — they are spoken on the fly. */
export function isAiWord(word: DictationWord): boolean {
  return word.id.startsWith('ai-');
}

/** Play a dictation word through the right channel (bundled file or TTS). */
export function playDictationWord(word: DictationWord): Promise<void> {
  if (isAiWord(word)) return speakPersian(word.word);
  return playId(dictationAudioId(word));
}
