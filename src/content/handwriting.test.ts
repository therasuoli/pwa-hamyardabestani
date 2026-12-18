import { describe, expect, it } from 'vitest';
import {
  TRACE_DIGITS,
  TRACE_LETTERS,
  TRACE_VIEWBOX,
  findTraceDigit,
  findTraceLetter,
  missingTraceLetters,
} from './handwriting';
import { PERSIAN_ALPHABET } from './alphabet';

function expectValidStrokes(entries: { id: string; strokes: { d: string; dot?: boolean }[] }) {
  for (const stroke of entries.strokes) {
    expect(stroke.d, entries.id).toMatch(/^M[\d.,\s]+/);
    // Generated outlines only use M/L/Q/Z (TrueType quadratic contours).
    const commandLetters = stroke.d.match(/[A-Z]/g) ?? [];
    for (const cmd of commandLetters) {
      expect(['M', 'L', 'Q', 'Z'], `${entries.id}: ${cmd}`).toContain(cmd);
    }
    const numbers = stroke.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    expect(numbers.length % 2, entries.id).toBe(0);
    for (let i = 0; i < numbers.length; i += 2) {
      expect(numbers[i], entries.id).toBeGreaterThanOrEqual(-1);
      expect(numbers[i], entries.id).toBeLessThanOrEqual(TRACE_VIEWBOX.width + 1);
      expect(numbers[i + 1], entries.id).toBeGreaterThanOrEqual(-1);
      expect(numbers[i + 1], entries.id).toBeLessThanOrEqual(TRACE_VIEWBOX.height + 1);
    }
  }
}

/** Letters whose Vazirmatn outline carries dots — they must be tap targets. */
const EXPECTED_DOT_LETTERS = new Set([
  'be', 'pe', 'te', 'se', 'jim', 'che', 'khe', 'zal', 'ze', 'zhe',
  'shin', 'zad', 'za', 'ghein', 'ghaf', 'fe', 'nun',
]);

describe('TRACE_LETTERS dataset', () => {
  it('has unique ids and letters', () => {
    expect(new Set(TRACE_LETTERS.map((l) => l.id)).size).toBe(TRACE_LETTERS.length);
    expect(new Set(TRACE_LETTERS.map((l) => l.char)).size).toBe(TRACE_LETTERS.length);
  });

  it('covers ALL 32 alphabet letters — id and char must match alphabet.ts', () => {
    // This is the invariant that makes the «تمرین خط» button work on every
    // letter detail page (v0.5.0 regression: 20 letters had no trace data).
    expect(missingTraceLetters()).toEqual([]);
    expect(TRACE_LETTERS.length).toBe(PERSIAN_ALPHABET.length);
    for (const a of PERSIAN_ALPHABET) {
      const trace = findTraceLetter(a.id);
      expect(trace, a.id).toBeDefined();
      expect(trace?.char, a.id).toBe(a.char);
    }
  });

  it('every letter has at least one stroke', () => {
    for (const letter of TRACE_LETTERS) {
      expect(letter.strokes.length).toBeGreaterThan(0);
    }
  });

  it('letters with dots expose them as tap targets (v0.6.0 outlines)', () => {
    for (const letter of TRACE_LETTERS) {
      const dotStrokes = letter.strokes.filter((s) => s.dot).length;
      if (EXPECTED_DOT_LETTERS.has(letter.id)) {
        expect(dotStrokes, letter.id).toBeGreaterThan(0);
      } else {
        expect(dotStrokes, letter.id).toBe(0);
      }
    }
  });

  it('stroke paths use only M/L/C/Q commands and stay inside the viewBox', () => {
    for (const letter of TRACE_LETTERS) expectValidStrokes(letter);
  });

  it('findTraceLetter resolves known ids only', () => {
    expect(findTraceLetter('be')).toBeDefined();
    expect(findTraceLetter('kaf')).toBeDefined(); // added in v0.5.0
    expect(findTraceLetter('does-not-exist')).toBeUndefined();
  });
});

describe('TRACE_DIGITS dataset (v0.5.0)', () => {
  it('contains the 10 Persian digits with unique ids and chars', () => {
    expect(TRACE_DIGITS.length).toBe(10);
    expect(new Set(TRACE_DIGITS.map((d) => d.id)).size).toBe(10);
    expect(new Set(TRACE_DIGITS.map((d) => d.char)).size).toBe(10);
    for (let n = 0; n <= 9; n++) {
      const digit = findTraceDigit(`digit-${n}`);
      expect(digit, `digit-${n}`).toBeDefined();
    }
  });

  it('digits speak their name through the bundled num-*.mp3 files', () => {
    for (let n = 0; n <= 9; n++) {
      expect(findTraceDigit(`digit-${n}`)?.audioId).toBe(`num-${n}`);
    }
  });

  it('digit stroke paths use only M/L/C/Q commands and stay inside the viewBox', () => {
    for (const digit of TRACE_DIGITS) expectValidStrokes(digit);
  });

  it('findTraceLetter also resolves digit ids (same trace route)', () => {
    expect(findTraceLetter('digit-7')).toBeDefined();
    expect(findTraceLetter('digit-10')).toBeUndefined();
  });
});
