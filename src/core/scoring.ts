/** Stars for a single answered item: only first-try correct answers earn a star. */
export function starsForQuestion(firstTry: boolean): number {
  return firstTry ? 1 : 0;
}

/** Bonus stars for finishing a full quiz, based on the first-try ratio. */
export function starsForQuizSummary(total: number, firstTryCorrect: number): number {
  const ratio = total === 0 ? 0 : firstTryCorrect / total;
  if (ratio === 1) return 3;
  if (ratio >= 0.7) return 2;
  if (ratio >= 0.4) return 1;
  return 0;
}

/** Stars for finishing a mini-game, based on a performance score. */
export function starsForGame(score: number, thresholds: [number, number]): number {
  if (score >= thresholds[0]) return 3;
  if (score >= thresholds[1]) return 2;
  return 1;
}
