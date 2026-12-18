/**
 * «زنگ و اعلان برنامه کلاسی» — the daily alarm / notification engine.
 *
 * What it really does (no fake promises):
 *   - While the app is running (foreground or installed PWA), a 30-second
 *     scheduler compares the clock with the parent-set alarm time.
 *   - On the first match (or on app open, when the alarm time already
 *     passed today — catch-up) it fires ONCE per day:
 *       1. a system notification with today's Shamsi date, shift and
 *          subjects (via the service worker when available, so it also
 *          works while the tab is hidden);
 *       2. the same schedule is ANNOUNCED with the app's AI Persian voice
 *          and a chime plays, so it works as an audible alarm.
 *   - The engine cannot wake the app when the browser has fully killed it
 *     (no push server); the parents' panel says so plainly.
 *
 * All gating lives here: alarm enabled + notification permission +
 * not-yet-fired-today. The store marks the fired day so a reload never
 * rings twice.
 */

import { useAudioSettings, playAlarmChime } from './audio';
import { speakPersian } from './speech';
import {
  dateKey,
  formatJalaliLong,
  persianWeekday,
  timeKey,
} from '../utils/jalali';
import { SHIFT_LABELS, effectiveShift, useScheduleStore } from '../store/schedule-store';

const CHECK_INTERVAL_MS = 30_000;
const NOTIFICATION_TAG = 'hamyar-schedule';

/* ------------------------------------------------------------------ */
/* Permission                                                          */
/* ------------------------------------------------------------------ */

export type NotifyPermission = 'granted' | 'denied' | 'default' | 'unsupported';

export function notifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

/** Ask the browser for notification permission; returns the new status. */
export async function requestNotifyPermission(): Promise<NotifyPermission> {
  if (notifyPermission() === 'unsupported') return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'default';
  } catch {
    return 'denied';
  }
}

/* ------------------------------------------------------------------ */
/* Schedule text (notification body + spoken announcement)             */
/* ------------------------------------------------------------------ */

export interface ScheduleAnnouncement {
  title: string;
  body: string;
  spoken: string;
}

/**
 * Build today's announcement: Shamsi date + shift + subject list.
 * Pure — unit-tested.
 */
export function buildAnnouncement(settings: {
  shiftMode: 'morning' | 'afternoon' | 'rotating';
  rotationAnchorDate: string;
  thursdayOn: boolean;
  days: string[][];
}, now: Date): ScheduleAnnouncement {
  const weekday = persianWeekday(now);
  const shift = effectiveShift(settings, now);
  const subjects = settings.days[weekday] ?? [];
  const dateLine = formatJalaliLong(now);

  if (!shift) {
    return {
      title: 'امروز تعطیل است',
      body: `${dateLine} — امروز کلاس نداری، خوش بگذراند و استراحت کن.`,
      spoken: `امروز ${dateLine} است؛ تعطیل است و کلاس نداری. روز خوبی داشته باشی.`,
    };
  }

  const shiftLabel = SHIFT_LABELS[shift];
  const subjectLine = subjects.length > 0 ? subjects.join('، ') : 'برنامه‌ای ثبت نشده است';
  return {
    title: 'برنامه امروز',
    body: `${dateLine} — شیفت ${shiftLabel} • ${subjectLine}`,
    spoken:
      subjects.length > 0
        ? `امروز ${dateLine} است؛ شیفت ${shiftLabel}. درس‌های امروز: ${subjects.join('، ')}.`
        : `امروز ${dateLine} است؛ شیفت ${shiftLabel}. برای امروز درسی ثبت نشده است.`,
  };
}

/* ------------------------------------------------------------------ */
/* Firing                                                              */
/* ------------------------------------------------------------------ */

/** Show one system notification (service worker first, then the page API). */
async function showSystemNotification(title: string, body: string): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
  const options: NotificationOptions & { lang?: string; dir?: 'rtl' } = {
    body,
    tag: NOTIFICATION_TAG,
    lang: 'fa',
    dir: 'rtl',
  };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, options);
        return;
      }
    }
    new Notification(title, options);
  } catch {
    // notifications unavailable — the in-app announcement still happens
  }
}

/** Ring in the app too: chime + the AI Persian voice reads the schedule. */
function announceInApp(spoken: string): void {
  try {
    playAlarmChime();
  } catch {
    // sound unavailable
  }
  if (useAudioSettings.getState().voiceEnabled) void speakPersian(spoken);
}

/**
 * Check whether the daily alarm should fire NOW (or was missed earlier
 * today) and fire it once. Returns true when it fired.
 */
export function checkAndFireDaily(now: Date): boolean {
  const store = useScheduleStore.getState();
  if (!store.alarmEnabled) return false;

  const today = dateKey(now);
  if (store.lastFiredKey === today) return false;

  const alarm = store.alarmTime;
  const current = timeKey(now);
  if (current < alarm) return false; // not time yet ('HH:MM' compares lexically)

  // Time to ring (or a catch-up ring later in the day).
  const announcement = buildAnnouncement(store, now);
  useScheduleStore.getState().markFiredToday(today);
  void showSystemNotification(announcement.title, announcement.body);
  announceInApp(announcement.spoken);
  return true;
}

/* ------------------------------------------------------------------ */
/* Background loop                                                     */
/* ------------------------------------------------------------------ */

let started = false;

/**
 * Start the 30-second scheduler + foreground catch-up. Runs once; returns
 * a stop function (used by nothing today, kept for tests).
 */
export function startScheduleNotifier(): () => void {
  if (started || typeof window === 'undefined') return () => undefined;
  started = true;

  // Catch-up: opened the app after the alarm time → ring immediately.
  window.setTimeout(() => checkAndFireDaily(new Date()), 2500);

  const timer = window.setInterval(() => checkAndFireDaily(new Date()), CHECK_INTERVAL_MS);

  const onVisible = (): void => {
    if (document.visibilityState === 'visible') checkAndFireDaily(new Date());
  };
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    started = false;
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
