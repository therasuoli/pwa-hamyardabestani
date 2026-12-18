import { beforeEach, describe, expect, it } from 'vitest';
import { buildAnnouncement, checkAndFireDaily } from './schedule-notifier';
import { useScheduleStore } from '../store/schedule-store';
import { dateFromKey } from '../utils/jalali';

/**
 * The daily alarm must ring exactly once per day, only when the parents
 * enabled it, and only at/after the set time. The announcement text feeds
 * both the system notification and the AI speaker, so it must contain the
 * Shamsi date, the shift and the subject list.
 */

function setStore(patch: Partial<ReturnType<typeof useScheduleStore.getState>>): void {
  useScheduleStore.setState(patch);
}

describe('buildAnnouncement', () => {
  beforeEach(() => {
    setStore({
      shiftMode: 'morning',
      rotationAnchorDate: '2026-03-21',
      thursdayOn: false,
      days: [
        ['فارسی', 'ریاضی', 'علوم'],
        [],
        [],
        [],
        [],
        [],
        [],
      ],
    });
  });

  it('includes the Shamsi date, shift and subjects on a school day', () => {
    // 2026-03-21 is a شنبه (Saturday)
    const a = buildAnnouncement(useScheduleStore.getState(), dateFromKey('2026-03-21'));
    expect(a.title).toBe('برنامه امروز');
    expect(a.body).toContain('شنبه ۱ فروردین ۱۴۰۵');
    expect(a.body).toContain('شیفت صبح');
    expect(a.body).toContain('فارسی، ریاضی، علوم');
    expect(a.spoken).toContain('درس‌های امروز');
  });

  it('announces a holiday on جمعه', () => {
    const a = buildAnnouncement(useScheduleStore.getState(), dateFromKey('2026-03-27')); // جمعه
    expect(a.title).toBe('امروز تعطیل است');
    expect(a.spoken).toContain('تعطیل');
  });

  it('announces a holiday on پنجشنبه unless enabled', () => {
    const thursday = dateFromKey('2026-03-26');
    expect(buildAnnouncement(useScheduleStore.getState(), thursday).title).toBe('امروز تعطیل است');
    setStore({ thursdayOn: true });
    expect(buildAnnouncement(useScheduleStore.getState(), thursday).title).toBe('برنامه امروز');
  });

  it('shows the afternoon shift in rotating mode on odd weeks', () => {
    setStore({ shiftMode: 'afternoon' });
    const a = buildAnnouncement(useScheduleStore.getState(), dateFromKey('2026-03-21'));
    expect(a.body).toContain('شیفت عصر');
  });

  it('handles an empty subject list without crashing', () => {
    setStore({ days: [[], [], [], [], [], [], []] });
    const a = buildAnnouncement(useScheduleStore.getState(), dateFromKey('2026-03-21'));
    expect(a.body).toContain('برنامه‌ای ثبت نشده است');
    expect(a.spoken).toContain('درسی ثبت نشده است');
  });
});

describe('checkAndFireDaily (one ring per day)', () => {
  beforeEach(() => {
    setStore({
      shiftMode: 'morning',
      rotationAnchorDate: '2026-03-21',
      thursdayOn: false,
      alarmEnabled: false,
      alarmTime: '06:30',
      notifyEnabled: false,
      lastFiredKey: null,
      days: [['فارسی'], [], [], [], [], [], []],
    });
  });

  it('does not fire when the alarm is disabled', () => {
    const now = dateFromKey('2026-03-21');
    now.setHours(7, 0);
    expect(checkAndFireDaily(now)).toBe(false);
    expect(useScheduleStore.getState().lastFiredKey).toBeNull();
  });

  it('does not fire before the alarm time', () => {
    setStore({ alarmEnabled: true, alarmTime: '06:30' });
    const now = dateFromKey('2026-03-21');
    now.setHours(6, 0);
    expect(checkAndFireDaily(now)).toBe(false);
    expect(useScheduleStore.getState().lastFiredKey).toBeNull();
  });

  it('fires once at/after the alarm time and marks the day', () => {
    setStore({ alarmEnabled: true, alarmTime: '06:30' });
    const now = dateFromKey('2026-03-21');
    now.setHours(6, 30);
    expect(checkAndFireDaily(now)).toBe(true);
    expect(useScheduleStore.getState().lastFiredKey).toBe('2026-03-21');

    // same day again → silent
    const later = dateFromKey('2026-03-21');
    later.setHours(18, 0);
    expect(checkAndFireDaily(later)).toBe(false);
  });

  it('rings again on a NEW day (daily alarm)', () => {
    setStore({ alarmEnabled: true, alarmTime: '06:30', lastFiredKey: '2026-03-21' });
    const nextDay = dateFromKey('2026-03-22');
    nextDay.setHours(6, 45);
    expect(checkAndFireDaily(nextDay)).toBe(true);
    expect(useScheduleStore.getState().lastFiredKey).toBe('2026-03-22');
  });

  it('catch-up ring: opens the app long after the alarm time', () => {
    setStore({ alarmEnabled: true, alarmTime: '06:30' });
    const late = dateFromKey('2026-03-21');
    late.setHours(15, 10);
    expect(checkAndFireDaily(late)).toBe(true);
  });
});
