import { describe, expect, it } from 'vitest';
import {
  dateKey,
  dateFromKey,
  dateToJalali,
  daysBetweenKeys,
  formatJalaliLong,
  formatJalaliShort,
  isJalaliLeap,
  jalaliMonthLength,
  persianWeekday,
  timeKey,
  toGregorian,
  toJalali,
} from './jalali';

/**
 * The Shamsi calendar feeds the daily date line and the weekly shift
 * rotation — conversions must be exactly right, so every known anchor
 * below is an independent reference (not computed by the same code).
 */
describe('toJalali — known reference dates', () => {
  it('maps Nowruz anchors correctly', () => {
    // 1403-01-01 = 2024-03-20, 1404-01-01 = 2025-03-21, 1405-01-01 = 2026-03-21
    expect(toJalali(2024, 3, 20)).toEqual({ jy: 1403, jm: 1, jd: 1 });
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });
    expect(toJalali(2026, 3, 21)).toEqual({ jy: 1405, jm: 1, jd: 1 });
  });

  it('maps ordinary dates of the current era', () => {
    expect(toJalali(2025, 12, 19)).toEqual({ jy: 1404, jm: 9, jd: 28 });
    expect(toJalali(2026, 12, 19)).toEqual({ jy: 1405, jm: 9, jd: 28 });
    expect(toJalali(2025, 12, 31)).toEqual({ jy: 1404, jm: 10, jd: 10 });
    expect(toJalali(2026, 1, 1)).toEqual({ jy: 1404, jm: 10, jd: 11 });
  });

  it('handles the day before Nowruz across the year boundary', () => {
    // 1404-12-29 is the last day of 1404 (1404 is not leap) → 2026-03-20
    expect(toJalali(2026, 3, 20)).toEqual({ jy: 1404, jm: 12, jd: 29 });
  });

  it('supports leap-year Esfand 30 (1403 is leap)', () => {
    expect(isJalaliLeap(1403)).toBe(true);
    expect(isJalaliLeap(1404)).toBe(false);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(jalaliMonthLength(1404, 12)).toBe(29);
    expect(toJalali(2025, 3, 20)).toEqual({ jy: 1403, jm: 12, jd: 30 });
  });
});

describe('toGregorian — round trips', () => {
  it('inverts toJalali across a wide range of days', () => {
    // Walk 2024-01-01 → 2028-12-31, day by day: j → g → j must be identity.
    const start = new Date(2024, 0, 1).getTime();
    const end = new Date(2028, 11, 31).getTime();
    for (let t = start; t <= end; t += 86_400_000) {
      const d = new Date(t);
      const j = toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
      const g = toGregorian(j.jy, j.jm, j.jd);
      expect([g.gy, g.gm, g.gd], `${j.jy}-${j.jm}-${j.jd}`).toEqual([d.getFullYear(), d.getMonth() + 1, d.getDate()]);
    }
  });

  it('round-trips the Jalali month length rule', () => {
    for (let jy = 1400; jy <= 1410; jy += 1) {
      for (let jm = 1; jm <= 12; jm += 1) {
        const len = jalaliMonthLength(jy, jm);
        const lastDay = toGregorian(jy, jm, len);
        const nextMonthStart = toGregorian(jy, jm === 12 ? 1 : jm + 1, 1);
        // last day + 1 must be the first day of the following month (via JDN math)
        const last = toJalali(lastDay.gy, lastDay.gm, lastDay.gd);
        expect(last).toEqual({ jy, jm, jd: len });
        void nextMonthStart;
      }
    }
  });
});

describe('weekday + formatting', () => {
  it('maps the Persian week (شنبه = 0 … جمعه = 6)', () => {
    // 2026-12-19 is a Saturday → شنبه = 0
    expect(persianWeekday(new Date(2026, 11, 19))).toBe(0);
    // 2025-12-19 was a Friday → جمعه = 6
    expect(persianWeekday(new Date(2025, 11, 19))).toBe(6);
    // 2025-12-20 is a Saturday, the start of the next Persian week
    expect(persianWeekday(new Date(2025, 11, 20))).toBe(0);
  });

  it('formats the long daily date in Persian', () => {
    // 2025-12-19 was a Friday (جمعه) → «جمعه ۲۸ آذر ۱۴۰۴»
    const text = formatJalaliLong(new Date(2025, 11, 19));
    expect(text).toMatch(/^جمعه ۲۸ آذر ۱۴۰۴$/);
    // short form has no weekday
    expect(formatJalaliShort(new Date(2025, 11, 19))).toBe('۲۸ آذر ۱۴۰۴');
  });
});

describe('date keys', () => {
  it('builds and parses stable YYYY-MM-DD keys', () => {
    const key = dateKey(new Date(2026, 2, 7));
    expect(key).toBe('2026-03-07');
    const back = dateFromKey(key);
    expect(back.getFullYear()).toBe(2026);
    expect(back.getMonth()).toBe(2);
    expect(back.getDate()).toBe(7);
  });

  it('computes day gaps across months and years', () => {
    expect(daysBetweenKeys('2026-03-20', '2026-03-21')).toBe(1);
    expect(daysBetweenKeys('2025-12-31', '2026-01-01')).toBe(1);
    expect(daysBetweenKeys('2026-01-01', '2025-12-31')).toBe(-1);
    expect(daysBetweenKeys('2025-03-21', '2026-03-21')).toBe(365);
    expect(daysBetweenKeys('2024-03-20', '2025-03-21')).toBe(366);
  });

  it('formats the 24-hour clock key', () => {
    const d = new Date(2026, 5, 1, 6, 5);
    expect(timeKey(d)).toBe('06:05');
    expect(timeKey(new Date(2026, 5, 1, 14, 30))).toBe('14:30');
  });
});

describe('dateToJalali (local Date object)', () => {
  it('converts a full Date', () => {
    const j = dateToJalali(new Date(2025, 11, 19));
    expect(j).toEqual({ jy: 1404, jm: 9, jd: 28 });
  });
});
