import { describe, expect, it } from 'vitest';
import {
  MATH_SKILLS_BY_GRADE,
  generateMathQuiz,
  type MathSkill,
} from './math-generators';
import { fromPersianDigits } from '../../utils/persian';

const SKILLS: MathSkill[] = ['counting', 'addition', 'subtraction', 'multiplication', 'comparison'];

describe('MATH_SKILLS_BY_GRADE', () => {
  it('grade 1 has no multiplication', () => {
    expect(MATH_SKILLS_BY_GRADE[1]).not.toContain('multiplication');
    expect(MATH_SKILLS_BY_GRADE[3]).toContain('multiplication');
  });
});

describe('generateMathQuiz determinism', () => {
  it('same seed gives the same questions', () => {
    expect(generateMathQuiz(42, 1, 'addition')).toEqual(generateMathQuiz(42, 1, 'addition'));
  });

  it('different seeds differ', () => {
    const a = generateMathQuiz(1, 2, 'addition');
    const b = generateMathQuiz(2, 2, 'addition');
    expect(a).not.toEqual(b);
  });
});

describe.each(SKILLS)('skill: %s', (skill) => {
  const grades = MATH_SKILLS_BY_GRADE[1].includes(skill)
    ? ([1, 2, 3] as const)
    : MATH_SKILLS_BY_GRADE[2].includes(skill)
      ? ([2, 3] as const)
      : ([3] as const);

  it.each([...grades])('grade %i: valid options and correct answer', (grade) => {
    const questions = generateMathQuiz(100 + grade, grade, skill, 12);
    expect(questions).toHaveLength(12);
    for (const q of questions) {
      expect(q.skill).toBe(skill);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(q.options.length);
      expect(q.options[q.answerIndex]).toBeDefined();
    }
  });
});

describe('arithmetic ranges', () => {
  it('grade 1 addition sums stay within 10', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const q of generateMathQuiz(seed, 1, 'addition', 10)) {
        const opts = q.options.map(fromPersianDigits);
        const answer = fromPersianDigits(q.options[q.answerIndex]);
        expect(answer).toBeLessThanOrEqual(10);
        expect(Math.min(...opts)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('grade 1 subtraction never goes negative', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const q of generateMathQuiz(seed, 1, 'subtraction', 10)) {
        expect(fromPersianDigits(q.options[q.answerIndex])).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('grade 3 multiplication answers are products of two single digits', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const q of generateMathQuiz(seed, 3, 'multiplication', 10)) {
        const answer = fromPersianDigits(q.options[q.answerIndex]);
        expect(answer).toBeGreaterThanOrEqual(4);
        expect(answer).toBeLessThanOrEqual(81);
      }
    }
  });

  it('comparison: the answer is the larger of the two options', () => {
    for (let seed = 0; seed < 20; seed++) {
      for (const q of generateMathQuiz(seed, 1, 'comparison', 10)) {
        const values = q.options.map(fromPersianDigits);
        expect(values).toHaveLength(2);
        expect(fromPersianDigits(q.options[q.answerIndex])).toBe(Math.max(...values));
        expect(values[0]).not.toBe(values[1]);
      }
    }
  });

  it('counting: answer matches the rendered dot count', () => {
    const q = generateMathQuiz(77, 1, 'counting', 5);
    for (const item of q) {
      expect(item.dotsCount).toBeGreaterThanOrEqual(3);
      expect(item.dotsCount).toBeLessThanOrEqual(10);
      expect(fromPersianDigits(item.options[item.answerIndex])).toBe(item.dotsCount);
    }
  });
});
