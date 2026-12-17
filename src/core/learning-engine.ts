export interface AttemptQualityInput {
  correct: boolean;
  attemptsUsed: number;
  responseTimeMs: number;
  hintsUsed: number;
}

export const SLOW_RESPONSE_MS = 15000;

/**
 * Deterministic 0..5 quality score for one attempt (SM-2 inspired).
 * - wrong answer → 0
 * - each extra try beyond the first costs 1.5
 * - each hint costs 1.0
 * - slow response costs 0.5
 */
export function attemptQuality(a: AttemptQualityInput): number {
  if (!a.correct) return 0;
  let q = 5;
  q -= Math.max(0, a.attemptsUsed - 1) * 1.5;
  q -= a.hintsUsed * 1;
  if (a.responseTimeMs > SLOW_RESPONSE_MS) q -= 0.5;
  return Math.min(5, Math.max(0, q));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Update a 0..100 mastery score from the previous value and the latest attempt.
 * A perfect first-try answer adds ~+20, a failure subtracts ~-20.
 */
export function updateMastery(previous: number, a: AttemptQualityInput): number {
  const q = attemptQuality(a);
  const delta = (q - 2.5) * 8;
  return Math.round(clamp(previous + delta, 0, 100));
}

export const INITIAL_MASTERY = 10;
