import { describe, expect, it } from 'vitest';
import { COLORS, SHAPES, colorById, shapeById } from '../../content/colors-shapes';
import { generateColorsQuiz } from './colors-generators';

describe('colors-shapes content', () => {
  it('has 10 unique colors with valid hex and unique ids', () => {
    expect(COLORS).toHaveLength(10);
    const ids = COLORS.map((c) => c.id);
    expect(new Set(ids).size).toBe(10);
    for (const c of COLORS) {
      expect(c.hex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(c.name.length).toBeGreaterThan(1);
      expect(colorById(c.id)).toBe(c);
    }
  });

  it('has 8 unique shapes with SVG markup and unique ids', () => {
    expect(SHAPES).toHaveLength(8);
    const ids = SHAPES.map((s) => s.id);
    expect(new Set(ids).size).toBe(8);
    for (const s of SHAPES) {
      expect(s.svg).toContain('<');
      expect(s.svg).not.toContain('fill=');
      expect(shapeById(s.id)).toBe(s);
    }
  });
});

describe('generateColorsQuiz', () => {
  it('is deterministic for the same seed', () => {
    const a = generateColorsQuiz(1234, 10);
    const b = generateColorsQuiz(1234, 10);
    expect(a).toEqual(b);
  });

  it('produces valid questions across the skill rotation', () => {
    const questions = generateColorsQuiz(42, 10);
    expect(questions).toHaveLength(10);
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.optionMedia).toHaveLength(4);
      expect(q.speak?.length ?? 0).toBeGreaterThan(0);
      if (q.skill === 'find-color') {
        expect(q.optionKind).toBe('color');
        for (const hex of q.optionMedia ?? []) expect(hex).toMatch(/^#[0-9a-f]{6}$/i);
        // every color option must be unique
        expect(new Set(q.optionMedia).size).toBe(4);
      }
      if (q.skill === 'find-shape') {
        expect(q.optionKind).toBe('shape');
        for (const id of q.optionMedia ?? []) expect(shapeById(id)).toBeDefined();
        expect(new Set(q.optionMedia).size).toBe(4);
      }
      if (q.skill === 'shape-color-match') {
        expect(q.optionKind).toBe('shape-color');
        const media = q.optionMedia ?? [];
        expect(new Set(media).size).toBe(4);
        const targetHex = media[q.answerIndex].split(':')[1];
        const hexes = media.map((m) => m.split(':')[1]);
        // exactly one option carries the target color
        expect(hexes.filter((h) => h === targetHex)).toHaveLength(1);
        for (const m of media) expect(shapeById(m.split(':')[0])).toBeDefined();
      }
    }
  });

  it('uses the speak id that matches the correct answer color/shape', () => {
    const questions = generateColorsQuiz(777, 10);
    for (const q of questions) {
      if (q.skill === 'find-color') {
        const correctHex = (q.optionMedia ?? [])[q.answerIndex];
        const color = COLORS.find((c) => c.hex === correctHex)!;
        expect(q.speak).toContain(`prompt-tap-color-${color.id}`);
      }
      if (q.skill === 'find-shape') {
        const correctShapeId = (q.optionMedia ?? [])[q.answerIndex];
        expect(q.speak).toContain(`prompt-find-shape-${correctShapeId}`);
      }
      if (q.skill === 'shape-color-match') {
        const targetHex = (q.optionMedia ?? [])[q.answerIndex].split(':')[1];
        const color = COLORS.find((c) => c.hex === targetHex)!;
        expect(q.speak).toContain(`color-${color.id}`);
      }
    }
  });
});
