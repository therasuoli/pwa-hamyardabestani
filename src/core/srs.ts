const DAY_MS = 24 * 60 * 60 * 1000;
const INTERVALS_DAYS = [1, 2, 4, 8, 16, 32] as const;

/** Spaced-repetition interval (in days) derived from mastery 0..100. */
export function intervalDaysForMastery(mastery: number): number {
  const idx = Math.min(INTERVALS_DAYS.length - 1, Math.floor(mastery / 20));
  return INTERVALS_DAYS[idx];
}

export function scheduleNext(lastPracticed: Date, mastery: number): Date {
  const days = intervalDaysForMastery(mastery);
  return new Date(lastPracticed.getTime() + days * DAY_MS);
}

export function isDue(nextDue: Date, now: Date = new Date()): boolean {
  return nextDue.getTime() <= now.getTime();
}
