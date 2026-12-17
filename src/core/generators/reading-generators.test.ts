import { describe, expect, it } from 'vitest';
import { generateReadingQuiz } from './reading-generators';
import { READING_WORDS } from '../../content/reading-words';
import { PERSIAN_ALPHABET } from '../../content/alphabet';

describe('reading words content', () => {
  it('words are non-empty and unique', () => {
    const words = READING_WORDS.map((w) => w.word);
    expect(new Set(words).size).toBe(words.length);
    for (const w of READING_WORDS) {
      expect(w.word.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('every character of every word is a Persian letter', () => {
    for (const w of READING_WORDS) {
      for (const ch of w.word) {
        const known = PERSIAN_ALPHABET.some((l) => l.char === ch) || ch === 'آ';
        expect(known, `unknown char "${ch}" in ${w.word}`).toBe(true);
      }
    }
  });
});

describe('generateReadingQuiz', () => {
  it('builds valid missing-letter questions', () => {
    const quiz = generateReadingQuiz(5, 8);
    expect(quiz).toHaveLength(8);
    for (const q of quiz) {
      expect(q.display).toContain('＿');
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answerIndex).toBeGreaterThanOrEqual(0);
      expect(q.skill).toBe('missing-letter');
    }
  });

  it('is deterministic', () => {
    expect(generateReadingQuiz(9)).toEqual(generateReadingQuiz(9));
  });
});
