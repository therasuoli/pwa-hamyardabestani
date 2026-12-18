/**
 * The pure text layer of «صدای هوشمند» — no DOM, no services.
 *
 * Every bundled audio clip (`public/audio/<id>.mp3`) has a Persian source
 * text. This module is the single source of truth that maps an audio id
 * back to that text, so the AI speaking pipeline (services/speech.ts) can
 * speak ANY clip id with the natural AI voice and keep the bundled MP3 as
 * the offline fallback. The id→text table mirrors scripts/generate-audio.py
 * exactly; if you add a clip there, add it here too.
 */

import { PERSIAN_ALPHABET } from '../content/alphabet';
import { READING_WORDS } from '../content/reading-words';
import { COLORS, SHAPES } from '../content/colors-shapes';
import { DICTATION_WORDS } from '../content/dictation';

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
/* Audio id → Persian text registry                                    */
/* ------------------------------------------------------------------ */

/** Static clip texts (prompts, operators, feedback) from generate-audio.py. */
const STATIC_CLIP_TEXT: Readonly<Record<string, string>> = {
  'op-plus': 'به‌اضافهٔ',
  'op-minus': 'منهای',
  'op-times': 'ضرب‌در',
  'op-divided': 'تقسیم بر',
  'op-equals': 'مساوی',
  'op-and': 'و',
  'q-howmuch': 'چند می‌شود؟',
  'prompt-letter-name': 'نام این حرف چیست؟',
  'prompt-next-letter': 'بعد از این حرف کدام حرف می‌آید؟',
  'prompt-missing-letter': 'کدام حرف جای خالی این کلمه را پر می‌کند؟',
  'prompt-count-dots': 'چند نقطه می‌بینی؟',
  'prompt-choose-sum': 'حاصل جمع را انتخاب کن',
  'prompt-choose-difference': 'حاصل تفریق را انتخاب کن',
  'prompt-choose-product': 'حاصل ضرب را انتخاب کن',
  'prompt-which-bigger': 'کدام عدد بزرگ‌تر است؟',
  'prompt-listen': 'گوش کن و حرف را پیدا کن',
  'prompt-dict-listen': 'گوش کن و کلمه را بساز',
  'prompt-which-shape-color': 'کدام شکل، این رنگ را دارد؟',
  'fx-praise-1': 'آفرین!',
  'fx-praise-2': 'عالی بود!',
  'fx-praise-3': 'بسیار خوب!',
  'fx-praise-4': 'همین‌طور ادامه بده!',
  'fx-try-1': 'اشتباه شد، دوباره تلاش کن.',
  'fx-try-2': 'نزدیک بود! یک بار دیگر.',
  'fx-done': 'آفرین! همه را درست جواب دادی.',
  'fx-welcome': 'سلام! خوش آمدی. آماده‌ی یادگیری هستی؟',
  'fx-great': 'تو یک ستاره گرفتی!',
};

const LETTER_BY_ID = new Map(PERSIAN_ALPHABET.map((l) => [l.id, l]));
const COLOR_BY_ID = new Map(COLORS.map((c) => [c.id, c.name]));
const SHAPE_BY_ID = new Map(SHAPES.map((s) => [s.id, s.name]));
const DICTATION_BY_ID = new Map(DICTATION_WORDS.map((w) => [w.id, w.word]));

/**
 * The Persian text spoken by a bundled audio id, or `null` for ids with no
 * spoken content. Covers every clip family in `public/audio/`:
 * letter-*, word-*, read-*, num-*, op-*, prompt-*, q-*, color-*, shape-*,
 * dict-* and fx-* feedback phrases.
 */
export function audioClipText(id: string): string | null {
  const direct = STATIC_CLIP_TEXT[id];
  if (direct) return direct;

  // Letters and their example words.
  if (id.startsWith('letter-')) return LETTER_BY_ID.get(id.slice(7))?.name ?? null;
  if (id.startsWith('word-')) return LETTER_BY_ID.get(id.slice(5))?.exampleWord ?? null;

  // Reading words by index.
  if (id.startsWith('read-')) {
    const i = Number(id.slice(5));
    return Number.isInteger(i) && i >= 0 && i < READING_WORDS.length ? READING_WORDS[i].word : null;
  }

  // Numbers: bundled files exist for 0..100 + hundreds + 1000, but the AI
  // voice can pronounce any number — numberAudioIds() guarantees the
  // fallback sequence only references files that exist.
  if (id.startsWith('num-')) {
    const n = Number(id.slice(4));
    return Number.isInteger(n) && n >= 0 ? intToPersianWords(n) : null;
  }

  // Per-letter quiz prompt variants.
  if (id.startsWith('prompt-find-letter-')) {
    const name = LETTER_BY_ID.get(id.slice(19))?.name;
    return name ? `کدام حرف ${name} است؟` : null;
  }
  if (id.startsWith('prompt-first-letter-')) {
    const word = LETTER_BY_ID.get(id.slice(20))?.exampleWord;
    return word ? `حرف اولِ کلمهٔ ${word} کدام است؟` : null;
  }

  // Colors & shapes.
  if (id.startsWith('color-')) return COLOR_BY_ID.get(id.slice(6)) ?? null;
  if (id.startsWith('shape-')) return SHAPE_BY_ID.get(id.slice(6)) ?? null;
  if (id.startsWith('prompt-tap-color-')) {
    const name = COLOR_BY_ID.get(id.slice(17));
    return name ? `روی رنگِ ${name} بزن` : null;
  }
  if (id.startsWith('prompt-find-shape-')) {
    const name = SHAPE_BY_ID.get(id.slice(18));
    return name ? `شکلِ ${name} را پیدا کن` : null;
  }

  // Dictation words.
  if (id.startsWith('dict-')) return DICTATION_BY_ID.get(id.slice(5)) ?? null;

  return null;
}
