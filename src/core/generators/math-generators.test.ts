import { describe, expect, it } from 'vitest';
import {
  MATH_SKILLS_BY_GRADE,
  generateMathQuiz,
  type MathSkill,
} from './math-generators';
import { fromPersianDigits } from '../../utils/persian';

const SKILLS: MathSkill[] = ['counting', 'addition', 'subtraction', 'multiplication', 'division', 'comparison'];

describe('MATH_SKILLS_BY_GRADE', () => {
  it('grade 1 has no multiplication', () => {
    expect(MATH_SKILLS_BY_GRADE[1]).not.toContain('multiplication');
    expect(MATH_SKILLS_BY_GRADE[3]).toContain('multiplication');
  });

  it('grades 1..6 are all defined and division starts at grade 4', () => {
    for (const g of [1, 2, 3, 4, 5, 6] as const) {
      expect(MATH_SKILLS_BY_GRADE[g].length).toBeGreaterThan(0);
    }
    expect(MATH_SKILLS_BY_GRADE[3]).not.toContain('division');
    for (const g of [4, 5, 6] as const) {
      expect(MATH_SKILLS_BY_GRADE[g]).toContain('division');
    }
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
  // Every skill is offered from its earliest grade up to 6.
  const firstGrade = ([1, 2, 3, 4] as const).find((g) => MATH_SKILLS_BY_GRADE[g].includes(skill)) ?? 4;
  const grades = [firstGrade, 5, 6] as const;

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

  it('grades 4..6 addition sums respect their ceilings', () => {
    const ceiling: Record<4 | 5 | 6, number> = { 4: 1000, 5: 10000, 6: 100000 };
    for (const grade of [4, 5, 6] as const) {
      for (let seed = 0; seed < 20; seed++) {
        for (const q of generateMathQuiz(seed, grade, 'addition', 10)) {
          expect(fromPersianDigits(q.options[q.answerIndex])).toBeLessThanOrEqual(ceiling[grade]);
        }
      }
    }
  });

  it('division: every question divides exactly (no remainders)', () => {
    for (const grade of [4, 5, 6] as const) {
      for (let seed = 0; seed < 30; seed++) {
        for (const q of generateMathQuiz(seed, grade, 'division', 10)) {
          // display is "A ÷ B = ؟" with Persian digits — parse A and B
          const [aStr, rest] = q.display!.split(' ÷ ');
          const a = fromPersianDigits(aStr);
          const b = fromPersianDigits(rest.split(' = ')[0]);
          const answer = fromPersianDigits(q.options[q.answerIndex]);
          expect(b).toBeGreaterThanOrEqual(2);
          expect(a).toBe(b * answer); // exact division
        }
      }
    }
  });

  it('grade 4 multiplication is 2-digit × 1-digit, grade 6 is 2-digit × 2-digit', () => {
    for (let seed = 0; seed < 20; seed++) {
      const q4 = generateMathQuiz(seed, 4, 'multiplication', 5);
      for (const q of q4) {
        const [aStr] = q.display!.split(' × ');
        expect(fromPersianDigits(aStr)).toBeGreaterThanOrEqual(10);
        expect(fromPersianDigits(aStr)).toBeLessThanOrEqual(99);
      }
      const q6 = generateMathQuiz(seed, 6, 'multiplication', 5);
      for (const q of q6) {
        const [aStr, rest] = q.display!.split(' × ');
        const bStr = rest.split(' = ')[0];
        expect(fromPersianDigits(aStr)).toBeGreaterThanOrEqual(21);
        expect(fromPersianDigits(bStr)).toBeGreaterThanOrEqual(11);
      }
    }
  });
});
