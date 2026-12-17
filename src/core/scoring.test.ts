import { describe, expect, it } from 'vitest';
import { starsForGame, starsForQuestion, starsForQuizSummary } from './scoring';

describe('starsForQuestion', () => {
  it('rewards only first-try correctness', () => {
    expect(starsForQuestion(true)).toBe(1);
    expect(starsForQuestion(false)).toBe(0);
  });
});

describe('starsForQuizSummary', () => {
  it('full score gives 3 stars', () => {
    expect(starsForQuizSummary(10, 10)).toBe(3);
  });

  it('70% gives 2 stars', () => {
    expect(starsForQuizSummary(10, 7)).toBe(2);
  });

  it('40% gives 1 star', () => {
    expect(starsForQuizSummary(10, 4)).toBe(1);
  });

  it('below 40% gives no stars', () => {
    expect(starsForQuizSummary(10, 3)).toBe(0);
    expect(starsForQuizSummary(0, 0)).toBe(0);
  });
});

describe('starsForGame', () => {
  it('maps score to star tiers', () => {
    expect(starsForGame(8, [6, 4])).toBe(3);
    expect(starsForGame(5, [6, 4])).toBe(2);
    expect(starsForGame(1, [6, 4])).toBe(1);
  });
});
