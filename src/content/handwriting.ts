/**
 * Original, hand-authored SVG stroke dataset for the handwriting studio.
 * Coordinates live in a 0×100 (x) × 0×120 (y) viewBox; the writing baseline
 * sits around y=80, dots above ≈ y=20 and dots below ≈ y=100.
 *
 * This dataset is intentionally small but original (clean-room): no stroke
 * data was copied from any existing tracing project.
 */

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
}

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
      { d: 'M30,62 Q50,86 70,62' },
      { d: 'M50,98 L50,102', dot: true },
    ],
  },
  {
    id: 'pe',
    char: 'پ',
    name: 'پِ',
    strokes: [
      { d: 'M30,62 Q50,86 70,62' },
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
      { d: 'M30,62 Q50,86 70,62' },
      { d: 'M42,18 L42,22', dot: true },
      { d: 'M58,18 L58,22', dot: true },
    ],
  },
  {
    id: 'se',
    char: 'ث',
    name: 'ثِ',
    strokes: [
      { d: 'M30,62 Q50,86 70,62' },
      { d: 'M35,18 L35,22', dot: true },
      { d: 'M50,18 L50,22', dot: true },
      { d: 'M65,18 L65,22', dot: true },
    ],
  },
  {
    id: 'nun',
    char: 'ن',
    name: 'نون',
    strokes: [
      { d: 'M30,62 Q50,86 70,62' },
      { d: 'M50,18 L50,22', dot: true },
    ],
  },
  {
    id: 'ye',
    char: 'ی',
    name: 'یِ',
    strokes: [
      { d: 'M30,62 Q50,86 70,62' },
      { d: 'M42,96 L42,100', dot: true },
      { d: 'M58,96 L58,100', dot: true },
    ],
  },
  {
    id: 'dal',
    char: 'د',
    name: 'دال',
    strokes: [{ d: 'M68,36 C70,60 56,72 34,68' }],
  },
  {
    id: 're',
    char: 'ر',
    name: 'رِ',
    strokes: [{ d: 'M64,36 C66,56 52,68 34,64' }],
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
    id: 'mim',
    char: 'م',
    name: 'میم',
    strokes: [
      { d: 'M58,48 C58,34 40,34 40,48 C40,60 56,62 58,52' },
      { d: 'M49,58 L49,84' },
    ],
  },
  {
    id: 'vav',
    char: 'و',
    name: 'واو',
    strokes: [{ d: 'M60,40 C60,28 44,28 44,40 C44,50 54,52 58,56 Q50,62 46,72 Q44,78 46,82' }],
  },
];

export function findTraceLetter(id: string): TraceLetter | undefined {
  return TRACE_LETTERS.find((l) => l.id === id);
}

/** Coverage (0..1) required to pass a tracing exercise. */
export const TRACE_PASS_COVERAGE = 0.7;
/** Distance (in viewBox units) considered "on the path". */
export const TRACE_TOLERANCE = 8;
