import { beforeEach, describe, expect, it } from 'vitest';
import { effectiveShift, rotationWeekIndex, subjectsFor, useScheduleStore } from './schedule-store';
import { dateFromKey } from '../utils/jalali';

/**
 * The shift logic decides which shift a school day belongs to — wrong
 * parity in the weekly rotation would send children to school at the
 * wrong time, so every rule is pinned by a test.
 */

function resetStore(): void {
  useScheduleStore.setState({
    shiftMode: 'morning',
    rotationAnchorDate: '2026-03-21',
    thursdayOn: false,
    days: [
      ['فارسی', 'ریاضی', 'علوم'], // شنبه
      ['فارسی', 'ریاضی'], // یکشنبه
      [], // دوشنبه
      [], // سه‌شنبه
      [], // چهارشنبه
      [], // پنجشنبه
      [], // جمعه
    ],
    alarmEnabled: false,
    alarmTime: '06:30',
    notifyEnabled: false,
    lastFiredKey: null,
  });
}

describe('effectiveShift', () => {
  beforeEach(resetStore);

  it('fixed morning / afternoon modes ignore the date', () => {
    const saturday = dateFromKey('2026-03-21'); // شنبه
    expect(effectiveShift({ shiftMode: 'morning', rotationAnchorDate: '2026-03-21', thursdayOn: false }, saturday)).toBe('morning');
    expect(effectiveShift({ shiftMode: 'afternoon', rotationAnchorDate: '2026-03-21', thursdayOn: false }, saturday)).toBe('afternoon');
  });

  it('جمعه is always a holiday', () => {
    const friday = dateFromKey('2026-03-27'); // جمعه
    expect(effectiveShift({ shiftMode: 'morning', rotationAnchorDate: '2026-03-21', thursdayOn: true }, friday)).toBeNull();
  });

  it('پنجشنبه is a holiday by default but can be enabled', () => {
    const thursday = dateFromKey('2026-03-26'); // پنجشنبه
    expect(effectiveShift({ shiftMode: 'morning', rotationAnchorDate: '2026-03-21', thursdayOn: false }, thursday)).toBeNull();
    expect(effectiveShift({ shiftMode: 'morning', rotationAnchorDate: '2026-03-21', thursdayOn: true }, thursday)).toBe('morning');
  });

  it('rotating: week 0 morning, week 1 afternoon, week 2 morning again', () => {
    const s = { shiftMode: 'rotating' as const, rotationAnchorDate: '2026-03-21', thursdayOn: false };
    // 2026-03-21 (anchor, شنبه) → week 0 → صبح
    expect(effectiveShift(s, dateFromKey('2026-03-24'))).toBe('morning');
    // 2026-03-28 (a week after the anchor) → week 1 → عصر
    expect(effectiveShift(s, dateFromKey('2026-03-30'))).toBe('afternoon');
    // 2026-04-04 → week 2 → صبح
    expect(effectiveShift(s, dateFromKey('2026-04-06'))).toBe('morning');
  });

  it('rotating parity survives mid-week anchor shifts', () => {
    // anchor mid-week (چهارشنبه 2026-03-25): the partial week is week 0
    const s = { shiftMode: 'rotating' as const, rotationAnchorDate: '2026-03-25', thursdayOn: false };
    expect(effectiveShift(s, dateFromKey('2026-03-25'))).toBe('morning'); // چهارشنبه — week 0
    expect(effectiveShift(s, dateFromKey('2026-03-26'))).toBeNull(); // پنجشنبه — off (thursdayOn false)
    expect(effectiveShift(s, dateFromKey('2026-03-21'))).toBe('morning'); // future anchor → week 0
    expect(effectiveShift(s, dateFromKey('2026-04-01'))).toBe('afternoon'); // next week
  });
});

describe('rotationWeekIndex', () => {
  it('counts whole weeks since the anchor', () => {
    expect(rotationWeekIndex('2026-03-21', dateFromKey('2026-03-21'))).toBe(0);
    expect(rotationWeekIndex('2026-03-21', dateFromKey('2026-03-27'))).toBe(0);
    expect(rotationWeekIndex('2026-03-21', dateFromKey('2026-03-28'))).toBe(1);
    expect(rotationWeekIndex('2026-03-21', dateFromKey('2026-06-27'))).toBe(14);
  });
});

describe('subjectsFor + store editing', () => {
  beforeEach(resetStore);

  it('returns the stored subjects of a weekday', () => {
    const s = useScheduleStore.getState();
    expect(subjectsFor(s, 0)).toEqual(['فارسی', 'ریاضی', 'علوم']);
    expect(subjectsFor(s, 6)).toEqual([]);
    expect(subjectsFor(s, 9)).toEqual([]);
  });

  it('edits one day without touching the others', () => {
    useScheduleStore.getState().setDaySubjects(2, ['علوم', 'هنر']);
    const s = useScheduleStore.getState();
    expect(s.days[2]).toEqual(['علوم', 'هنر']);
    expect(s.days[0]).toEqual(['فارسی', 'ریاضی', 'علوم']);
  });

  it('ignores invalid weekday indices', () => {
    useScheduleStore.getState().setDaySubjects(-1, ['x']);
    useScheduleStore.getState().setDaySubjects(7, ['x']);
    expect(useScheduleStore.getState().days[0]).toEqual(['فارسی', 'ریاضی', 'علوم']);
  });
});
