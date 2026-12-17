import { describe, expect, it } from 'vitest';
import { intervalDaysForMastery, isDue, scheduleNext } from './srs';

describe('intervalDaysForMastery', () => {
  it('follows the mastery ladder', () => {
    expect(intervalDaysForMastery(0)).toBe(1);
    expect(intervalDaysForMastery(19)).toBe(1);
    expect(intervalDaysForMastery(20)).toBe(2);
    expect(intervalDaysForMastery(55)).toBe(4);
    expect(intervalDaysForMastery(60)).toBe(8);
    expect(intervalDaysForMastery(85)).toBe(16);
    expect(intervalDaysForMastery(100)).toBe(32);
  });
});

describe('scheduleNext', () => {
  it('schedules the next review by mastery', () => {
    const last = new Date('2026-01-01T00:00:00Z');
    expect(scheduleNext(last, 0).getTime()).toBe(last.getTime() + 1 * 86400000);
    expect(scheduleNext(last, 60).getTime()).toBe(last.getTime() + 8 * 86400000);
    expect(scheduleNext(last, 100).getTime()).toBe(last.getTime() + 32 * 86400000);
  });
});

describe('isDue', () => {
  it('detects due and not-due items', () => {
    const now = new Date('2026-06-01T00:00:00Z');
    expect(isDue(new Date('2026-05-31T00:00:00Z'), now)).toBe(true);
    expect(isDue(new Date('2026-06-02T00:00:00Z'), now)).toBe(false);
  });
});
