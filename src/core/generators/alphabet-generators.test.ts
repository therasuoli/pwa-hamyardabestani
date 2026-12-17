import { describe, expect, it } from 'vitest';
import { generateAlphabetQuiz } from './alphabet-generators';
import { PERSIAN_ALPHABET } from '../../content/alphabet';

describe('generateAlphabetQuiz', () => {
  const quiz = generateAlphabetQuiz(42, 10);

  it('generates the requested number of questions', () => {
    expect(quiz).toHaveLength(10);
  });

  it('has exactly 4 unique options with a valid answer index', () => {
    for (const q of quiz) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.answerIndex).toBeLessThan(4);
    }
  });

  it('is deterministic', () => {
    expect(generateAlphabetQuiz(42, 10)).toEqual(quiz);
  });

  it('letter-name answers are real letter names', () => {
    const names = new Set(PERSIAN_ALPHABET.map((l) => l.name));
    for (const q of quiz.filter((x) => x.skill === 'letter-name')) {
      expect(names.has(q.options[q.answerIndex])).toBe(true);
    }
  });

  it('missing-letter questions show a word with a blank', () => {
    for (const q of quiz.filter((x) => x.skill === 'missing-letter')) {
      expect(q.display).toContain('＿');
    }
  });
});
