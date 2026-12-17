import { describe, expect, it } from 'vitest';
import { attemptQuality, clamp, updateMastery } from './learning-engine';

describe('attemptQuality', () => {
  it('perfect first-try answer scores 5', () => {
    expect(attemptQuality({ correct: true, attemptsUsed: 1, responseTimeMs: 3000, hintsUsed: 0 })).toBe(5);
  });

  it('wrong answer scores 0 regardless of speed', () => {
    expect(attemptQuality({ correct: false, attemptsUsed: 1, responseTimeMs: 100, hintsUsed: 0 })).toBe(0);
  });

  it('penalizes extra attempts', () => {
    expect(
      attemptQuality({ correct: true, attemptsUsed: 2, responseTimeMs: 3000, hintsUsed: 0 }),
    ).toBe(3.5);
  });

  it('penalizes hints', () => {
    expect(attemptQuality({ correct: true, attemptsUsed: 1, responseTimeMs: 3000, hintsUsed: 2 })).toBe(3);
  });

  it('penalizes slow responses', () => {
    expect(attemptQuality({ correct: true, attemptsUsed: 1, responseTimeMs: 20000, hintsUsed: 0 })).toBe(4.5);
  });

  it('clamps at 0 when heavily penalized', () => {
    expect(attemptQuality({ correct: true, attemptsUsed: 4, responseTimeMs: 30000, hintsUsed: 3 })).toBe(0);
  });
});

describe('updateMastery', () => {
  it('raises mastery on a perfect answer by about 20', () => {
    expect(updateMastery(10, { correct: true, attemptsUsed: 1, responseTimeMs: 1000, hintsUsed: 0 })).toBe(30);
  });

  it('drops mastery to 0 on failure', () => {
    expect(updateMastery(10, { correct: false, attemptsUsed: 1, responseTimeMs: 1000, hintsUsed: 0 })).toBe(0);
  });

  it('never exceeds 100', () => {
    expect(updateMastery(95, { correct: true, attemptsUsed: 1, responseTimeMs: 100, hintsUsed: 0 })).toBe(100);
  });

  it('never goes below 0', () => {
    expect(updateMastery(5, { correct: false, attemptsUsed: 1, responseTimeMs: 100, hintsUsed: 0 })).toBe(0);
  });

  it('keeps mastery unchanged for a neutral answer', () => {
    // one extra try (−1.5) + one hint (−1) ⇒ q = 2.5 ⇒ delta = 0 (fast response, no slow penalty)
    expect(updateMastery(50, { correct: true, attemptsUsed: 2, responseTimeMs: 5000, hintsUsed: 1 })).toBe(50);
  });
});

describe('clamp', () => {
  it('clamps within range', () => {
    expect(clamp(150, 0, 100)).toBe(100);
    expect(clamp(-5, 0, 100)).toBe(0);
    expect(clamp(50, 0, 100)).toBe(50);
  });
});
