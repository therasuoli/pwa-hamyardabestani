/**
 * Original, hand-authored SVG stroke dataset for the handwriting studio.
 * Coordinates live in a 0×100 (x) × 0×120 (y) viewBox; the writing baseline
 * sits around y=80, dots above ≈ y=20 and dots below ≈ y=100.
 *
 * v0.5.0: the dataset now covers ALL 32 letters of the Persian alphabet —
 * every id matches its counterpart in content/alphabet.ts, so the
 * «تمرین خط» button on every letter detail page leads to a real exercise
 * (previously 20 letters had no trace data and showed a «not found» error).
 *
 * A digit studio (۰ تا ۹) was added too: TRACE_DIGITS reuses the same
 * TraceLetter shape, speaks its name through the bundled num-*.mp3 files.
 *
 * This dataset is intentionally original (clean-room): no stroke data was
 * copied from any existing tracing project. Paths use only M/L/C/Q commands.
 */

import { PERSIAN_ALPHABET } from './alphabet';

export const TRACE_VIEWBOX = { width: 100, height: 120 } as const;
export const TRACE_BASELINE_Y = 80;

export interface StrokeDef {
  /** SVG path using only M/L/C/Q commands. */
  d: string;
  /** Dots (ب، ت …) are rendered and evaluated as a tap on a small spot. */
  dot?: boolean;
}

export interface TraceLetter {
  id: string;
  char: string;
  name: string;
  strokes: StrokeDef[];
  /** Audio id spoken on the trace page (default: `letter-${id}`). */
  audioId?: string;
}

/** The shallow bowl shared by ب پ ت ث ن ی — drawn right-to-left like on paper. */
const BOWL = 'M30,62 Q50,86 70,62';

export const TRACE_LETTERS: TraceLetter[] = [
  {
    id: 'alef',
    char: 'ا',
    name: 'اَلِف',
    strokes: [{ d: 'M50,30 L50,80' }],
  },
  {
    id: 'be',
    char: 'ب',
    name: 'بِ',
    strokes: [
      { d: BOWL },
      { d: 'M50,98 L50,102', dot: true },
    ],
  },
  {
    id: 'pe',
    char: 'پ',
    name: 'پِ',
    strokes: [
      { d: BOWL },
      { d: 'M36,98 L36,102', dot: true },
      { d: 'M50,98 L50,102', dot: true },
      { d: 'M64,98 L64,102', dot: true },
    ],
  },
  {
    id: 'te',
    char: 'ت',
    name: 'تِ',
    strokes: [
      { d: BOWL },
      { d: 'M42,18 L42,22', dot: true },
      { d: 'M58,18 L58,22', dot: true },
    ],
  },
  {
    id: 'se',
    char: 'ث',
    name: 'ثِ',
    strokes: [
      { d: BOWL },
      { d: 'M35,18 L35,22', dot: true },
      { d: 'M50,18 L50,22', dot: true },
      { d: 'M65,18 L65,22', dot: true },
    ],
  },
  {
    id: 'jim',
    char: 'ج',
    name: 'جیم',
    strokes: [{ d: 'M30,42 L64,42 Q74,42 70,54 Q62,76 36,68' }],
  },
  {
    id: 'che',
    char: 'چ',
    name: 'چِ',
    strokes: [
      { d: 'M30,42 L64,42 Q74,42 70,54 Q62,76 36,68' },
      { d: 'M40,56 L40,60', dot: true },
      { d: 'M50,59 L50,63', dot: true },
      { d: 'M60,56 L60,60', dot: true },
    ],
  },
  {
    id: 'he-hutti',
    char: 'ح',
    name: 'حِ',
    strokes: [{ d: 'M30,42 L64,42 Q74,42 70,54 Q62,76 36,68' }],
  },
  {
    id: 'khe',
    char: 'خ',
    name: 'خِ',
    strokes: [
      { d: 'M30,42 L64,42 Q74,42 70,54 Q62,76 36,68' },
      { d: 'M48,28 L48,32', dot: true },
    ],
  },
  {
    id: 'dal',
    char: 'د',
    name: 'دال',
    strokes: [{ d: 'M68,36 C70,60 56,72 34,68' }],
  },
  {
    id: 'zal',
    char: 'ذ',
    name: 'ذال',
    strokes: [
      { d: 'M68,36 C70,60 56,72 34,68' },
      { d: 'M52,24 L52,28', dot: true },
    ],
  },
  {
    id: 're',
    char: 'ر',
    name: 'رِ',
    strokes: [{ d: 'M64,36 C66,56 52,68 34,64' }],
  },
  {
    id: 'ze',
    char: 'ز',
    name: 'زِ',
    strokes: [
      { d: 'M64,36 C66,56 52,68 34,64' },
      { d: 'M50,26 L50,30', dot: true },
    ],
  },
  {
    id: 'zhe',
    char: 'ژ',
    name: 'ژِ',
    strokes: [
      { d: 'M64,36 C66,56 52,68 34,64' },
      { d: 'M38,26 L38,30', dot: true },
      { d: 'M50,28 L50,32', dot: true },
      { d: 'M62,26 L62,30', dot: true },
    ],
  },
  {
    id: 'sin',
    char: 'س',
    name: 'سین',
    strokes: [
      {
        d: 'M25,52 L33,36 L41,52 L49,36 L57,52 L65,36 L73,52 Q78,66 50,68 Q30,68 26,58',
      },
    ],
  },
  {
    id: 'shin',
    char: 'ش',
    name: 'شین',
    strokes: [
      {
        d: 'M25,52 L33,36 L41,52 L49,36 L57,52 L65,36 L73,52 Q78,66 50,68 Q30,68 26,58',
      },
      { d: 'M35,20 L35,24', dot: true },
      { d: 'M50,22 L50,26', dot: true },
      { d: 'M65,20 L65,24', dot: true },
    ],
  },
  {
    id: 'sad',
    char: 'ص',
    name: 'صاد',
    strokes: [
      { d: 'M32,42 Q32,32 44,34 Q52,36 46,46 Q40,54 32,50' },
      { d: 'M24,56 Q26,74 50,74 Q72,74 74,56 L68,44' },
    ],
  },
  {
    id: 'zad',
    char: 'ض',
    name: 'ضاد',
    strokes: [
      { d: 'M32,42 Q32,32 44,34 Q52,36 46,46 Q40,54 32,50' },
      { d: 'M24,56 Q26,74 50,74 Q72,74 74,56 L68,44' },
      { d: 'M38,24 L38,28', dot: true },
    ],
  },
  {
    id: 'ta',
    char: 'ط',
    name: 'طِ',
    strokes: [
      { d: 'M38,50 Q40,38 54,40 Q64,42 58,52 Q50,60 40,54' },
      { d: 'M64,36 L64,78' },
    ],
  },
  {
    id: 'za',
    char: 'ظ',
    name: 'ظِ',
    strokes: [
      { d: 'M38,50 Q40,38 54,40 Q64,42 58,52 Q50,60 40,54' },
      { d: 'M64,36 L64,78' },
      { d: 'M50,28 L50,32', dot: true },
    ],
  },
  {
    id: 'ein',
    char: 'ع',
    name: 'عین',
    strokes: [
      { d: 'M28,40 Q40,32 44,42 Q44,52 34,50' },
      { d: 'M62,46 Q70,62 60,74 Q50,84 36,78' },
    ],
  },
  {
    id: 'ghein',
    char: 'غ',
    name: 'غین',
    strokes: [
      { d: 'M28,40 Q40,32 44,42 Q44,52 34,50' },
      { d: 'M62,46 Q70,62 60,74 Q50,84 36,78' },
      { d: 'M34,24 L34,28', dot: true },
    ],
  },
  {
    id: 'fe',
    char: 'ف',
    name: 'فِ',
    strokes: [
      { d: 'M42,40 Q42,28 54,28 Q64,28 64,40 Q64,50 54,50 Q44,50 42,40' },
      { d: 'M58,48 Q72,56 66,70 Q58,82 40,78' },
    ],
  },
  {
    id: 'ghaf',
    char: 'ق',
    name: 'قاف',
    strokes: [
      { d: 'M42,40 Q42,28 54,28 Q64,28 64,40 Q64,50 54,50 Q44,50 42,40' },
      { d: 'M58,48 Q72,56 66,70 Q58,82 40,78' },
      { d: 'M46,16 L46,20', dot: true },
      { d: 'M58,16 L58,20', dot: true },
    ],
  },
  {
    id: 'kaf',
    char: 'ک',
    name: 'کاف',
    strokes: [
      { d: 'M28,40 L66,32' },
      { d: 'M50,40 Q64,44 62,58 Q60,72 46,72 Q36,70 36,56 Q38,46 48,44' },
    ],
  },
  {
    id: 'gaf',
    char: 'گ',
    name: 'گاف',
    strokes: [
      { d: 'M28,40 L66,32' },
      { d: 'M44,24 L58,18' },
      { d: 'M50,40 Q64,44 62,58 Q60,72 46,72 Q36,70 36,56 Q38,46 48,44' },
    ],
  },
  {
    id: 'lam',
    char: 'ل',
    name: 'لام',
    strokes: [{ d: 'M64,32 L64,74 Q60,86 40,80 Q30,77 28,70' }],
  },
  {
    id: 'mim',
    char: 'م',
    name: 'میم',
    strokes: [
      { d: 'M58,48 C58,34 40,34 40,48 C40,60 56,62 58,52' },
      { d: 'M49,58 L49,84' },
    ],
  },
  {
    id: 'nun',
    char: 'ن',
    name: 'نون',
    strokes: [
      { d: BOWL },
      { d: 'M50,18 L50,22', dot: true },
    ],
  },
  {
    id: 'vav',
    char: 'و',
    name: 'واو',
    strokes: [{ d: 'M60,40 C60,28 44,28 44,40 C44,50 54,52 58,56 Q50,62 46,72 Q44,78 46,82' }],
  },
  {
    id: 'he-do-cheshm',
    char: 'ه',
    name: 'هِ',
    strokes: [
      { d: 'M60,46 Q60,34 46,34 Q32,34 32,50 Q32,64 46,64 Q54,64 58,58' },
      { d: 'M32,58 Q28,72 40,78' },
    ],
  },
  {
    id: 'ye',
    char: 'ی',
    name: 'یِ',
    strokes: [
      { d: BOWL },
      { d: 'M42,96 L42,100', dot: true },
      { d: 'M58,96 L58,100', dot: true },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Digit studio (۰ تا ۹) — same tracing surface, num-*.mp3 names       */
/* ------------------------------------------------------------------ */

export const TRACE_DIGITS: TraceLetter[] = [
  {
    id: 'digit-0',
    char: '۰',
    name: 'صفر',
    audioId: 'num-0',
    strokes: [{ d: 'M42,50 Q42,36 54,36 Q66,36 66,50 Q66,64 54,64 Q42,64 42,50' }],
  },
  {
    id: 'digit-1',
    char: '۱',
    name: 'یک',
    audioId: 'num-1',
    strokes: [{ d: 'M44,42 L54,36 L54,78' }],
  },
  {
    id: 'digit-2',
    char: '۲',
    name: 'دو',
    audioId: 'num-2',
    strokes: [{ d: 'M40,44 Q42,34 52,34 Q62,34 62,44 Q62,54 50,62 L38,76 L64,76' }],
  },
  {
    id: 'digit-3',
    char: '۳',
    name: 'سه',
    audioId: 'num-3',
    strokes: [{ d: 'M36,40 Q44,32 52,40 Q58,46 50,52 Q60,58 60,66 Q58,76 44,74' }],
  },
  {
    id: 'digit-4',
    char: '۴',
    name: 'چهار',
    audioId: 'num-4',
    strokes: [{ d: 'M34,38 L56,52 L66,38' }, { d: 'M66,38 L66,78' }],
  },
  {
    id: 'digit-5',
    char: '۵',
    name: 'پنج',
    audioId: 'num-5',
    strokes: [{ d: 'M54,32 Q70,36 66,50 Q62,64 50,64 Q36,64 38,50 Q40,38 52,38' }],
  },
  {
    id: 'digit-6',
    char: '۶',
    name: 'شش',
    audioId: 'num-6',
    strokes: [{ d: 'M34,40 Q34,34 44,34 L60,34 Q64,44 56,56 Q48,68 36,74' }],
  },
  {
    id: 'digit-7',
    char: '۷',
    name: 'هفت',
    audioId: 'num-7',
    strokes: [{ d: 'M36,36 L52,76 L68,36' }],
  },
  {
    id: 'digit-8',
    char: '۸',
    name: 'هشت',
    audioId: 'num-8',
    strokes: [{ d: 'M36,76 L52,36 L68,76' }],
  },
  {
    id: 'digit-9',
    char: '۹',
    name: 'نه',
    audioId: 'num-9',
    strokes: [{ d: 'M62,48 Q62,36 50,36 Q38,36 38,48 Q38,60 50,60 Q56,60 60,56 Q64,66 58,75 Q52,82 42,80' }],
  },
];

export function findTraceLetter(id: string): TraceLetter | undefined {
  return TRACE_LETTERS.find((l) => l.id === id) ?? TRACE_DIGITS.find((d) => d.id === id);
}

export function findTraceDigit(id: string): TraceLetter | undefined {
  return TRACE_DIGITS.find((d) => d.id === id);
}

/** Audio id spoken on the trace page for a trace entry. */
export function traceAudioId(entry: TraceLetter): string {
  return entry.audioId ?? `letter-${entry.id}`;
}

/**
 * Every letter of the alphabet must have a trace exercise with the same id
 * and the same character — this is the invariant that makes the
 * «تمرین خط» button work on all 32 letter detail pages.
 */
export function missingTraceLetters(): string[] {
  return PERSIAN_ALPHABET.filter((a) => !TRACE_LETTERS.some((t) => t.id === a.id)).map((a) => a.id);
}

/** Coverage (0..1) required to pass a tracing exercise. */
export const TRACE_PASS_COVERAGE = 0.7;
/** Distance (in viewBox units) considered "on the path". */
export const TRACE_TOLERANCE = 8;
