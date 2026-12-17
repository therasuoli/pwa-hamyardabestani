import { describe, expect, it } from 'vitest';
import { TRACE_LETTERS, TRACE_VIEWBOX, findTraceLetter } from './handwriting';

describe('TRACE_LETTERS dataset', () => {
  it('has unique ids and letters', () => {
    expect(new Set(TRACE_LETTERS.map((l) => l.id)).size).toBe(TRACE_LETTERS.length);
    expect(new Set(TRACE_LETTERS.map((l) => l.char)).size).toBe(TRACE_LETTERS.length);
  });

  it('every letter has at least one stroke', () => {
    for (const letter of TRACE_LETTERS) {
      expect(letter.strokes.length).toBeGreaterThan(0);
    }
  });

  it('stroke paths use only M/L/C/Q commands and stay inside the viewBox', () => {
    for (const letter of TRACE_LETTERS) {
      for (const stroke of letter.strokes) {
        expect(stroke.d).toMatch(/^M[\d.,\s]+/);
        expect(stroke.d).not.toMatch(/[ABD-KN-OS-Z]/); // only C, L, M, Q commands allowed
        const numbers = stroke.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
        expect(numbers.length % 2).toBe(0);
        for (let i = 0; i < numbers.length; i += 2) {
          expect(numbers[i]).toBeGreaterThanOrEqual(-1);
          expect(numbers[i]).toBeLessThanOrEqual(TRACE_VIEWBOX.width + 1);
          expect(numbers[i + 1]).toBeGreaterThanOrEqual(-1);
          expect(numbers[i + 1]).toBeLessThanOrEqual(TRACE_VIEWBOX.height + 1);
        }
      }
    }
  });

  it('findTraceLetter resolves known ids only', () => {
    expect(findTraceLetter('be')).toBeDefined();
    expect(findTraceLetter('does-not-exist')).toBeUndefined();
  });
});
