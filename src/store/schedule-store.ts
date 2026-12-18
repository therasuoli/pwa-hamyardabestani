import { create } from 'zustand';
import { dateKey, daysBetweenKeys, persianWeekday } from '../utils/jalali';

/**
 * «برنامه کلاسی» — the class-schedule store.
 *
 * Device-level settings (not per student): every child of the family uses
 * the same school week, shift and alarm. Persisted in localStorage.
 *
 * Shifts:
 *   - morning: ثابت صبح
 *   - afternoon: ثابت عصر
 *   - rotating: one full week morning, the next week afternoon. The parity
 *     comes from whole weeks elapsed since `rotationAnchorDate` (a
 *     'YYYY-MM-DD' gregorian key), so it survives reloads and stays stable.
 *
 * Week layout: Persian week 0 = شنبه … 6 = جمعه. جمعه is always a holiday;
 * پنجشنبه is a holiday by default (`thursdayOn: false`) and can be enabled
 * by the parents.
 */

export type ShiftMode = 'morning' | 'afternoon' | 'rotating';
export type Shift = 'morning' | 'afternoon';

export const SHIFT_LABELS: Record<Shift, string> = {
  morning: 'صبح',
  afternoon: 'عصر',
};

export const SHIFT_MODE_LABELS: Record<ShiftMode, string> = {
  morning: 'ثابت صبح',
  afternoon: 'ثابت عصر',
  rotating: 'چرخشی هفتگی',
};

export const PERSIAN_WEEKDAYS_SHORT = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;

/** Subjects of a typical Iranian elementary week — the editable default. */
const DEFAULT_DAYS: string[][] = [
  ['فارسی', 'ریاضی', 'علوم'], // شنبه
  ['فارسی', 'ریاضی', 'هدیه‌ها'], // یکشنبه
  ['فارسی', 'ریاضی', 'انگلیسی'], // دوشنبه
  ['فارسی', 'ریاضی', 'هنر'], // سه‌شنبه
  ['فارسی', 'ریاضی', 'ورزش'], // چهارشنبه
  ['فارسی', 'ریاضی', 'قرآن'], // پنجشنبه (بی‌اثر وقتی تعطیل است)
  [], // جمعه — همیشه تعطیل
];

export interface ScheduleSettings {
  shiftMode: ShiftMode;
  /** 'YYYY-MM-DD' gregorian key the weekly rotation counts from. */
  rotationAnchorDate: string;
  /** پنجشنبه کلاس دارد؟ (default: no — Thursdays are usually off) */
  thursdayOn: boolean;
  /** Subjects per Persian weekday (index 0 = شنبه). جمعه stays empty. */
  days: string[][];
  alarmEnabled: boolean;
  /** 'HH:MM' 24-hour */
  alarmTime: string;
  /** Show the daily schedule notification. */
  notifyEnabled: boolean;
  /** dateKey of the last fired daily alarm (one alarm per day). */
  lastFiredKey: string | null;
}

interface ScheduleStore extends ScheduleSettings {
  setShiftMode: (mode: ShiftMode) => void;
  setThursdayOn: (v: boolean) => void;
  setDaySubjects: (weekday: number, subjects: string[]) => void;
  setAlarmEnabled: (v: boolean) => void;
  setAlarmTime: (v: string) => void;
  setNotifyEnabled: (v: boolean) => void;
  markFiredToday: (key: string) => void;
}

const STORAGE_KEY = 'hamyar.schedule.v1';

function defaultSettings(): ScheduleSettings {
  return {
    shiftMode: 'morning',
    rotationAnchorDate: dateKey(new Date()),
    thursdayOn: false,
    days: DEFAULT_DAYS.map((d) => [...d]),
    alarmEnabled: false,
    alarmTime: '06:30',
    notifyEnabled: false,
    lastFiredKey: null,
  };
}

function loadPersisted(): ScheduleSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings();
    const p = JSON.parse(raw) as Partial<ScheduleSettings>;
    const def = defaultSettings();
    const days =
      Array.isArray(p.days) && p.days.length === 7
        ? p.days.map((list) =>
            Array.isArray(list) ? list.filter((s) => typeof s === 'string' && s.trim().length > 0) : [],
          )
        : def.days;
    return {
      shiftMode: p.shiftMode === 'afternoon' || p.shiftMode === 'rotating' ? p.shiftMode : 'morning',
      rotationAnchorDate: typeof p.rotationAnchorDate === 'string' ? p.rotationAnchorDate : def.rotationAnchorDate,
      thursdayOn: p.thursdayOn === true,
      days,
      alarmEnabled: p.alarmEnabled === true,
      alarmTime: typeof p.alarmTime === 'string' && /^\d{2}:\d{2}$/.test(p.alarmTime) ? p.alarmTime : def.alarmTime,
      notifyEnabled: p.notifyEnabled === true,
      lastFiredKey: typeof p.lastFiredKey === 'string' ? p.lastFiredKey : null,
    };
  } catch {
    return defaultSettings();
  }
}

function persist(s: ScheduleStore): void {
  try {
    const {
      setShiftMode: _a,
      setThursdayOn: _b,
      setDaySubjects: _c,
      setAlarmEnabled: _d,
      setAlarmTime: _e,
      setNotifyEnabled: _f,
      markFiredToday: _g,
      ...data
    } = s;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable — keep in-memory settings only
  }
}

export const useScheduleStore = create<ScheduleStore>((set, get) => ({
  ...loadPersisted(),
  setShiftMode: (mode) => {
    set((s) => {
      // Re-anchor whenever rotation is (re)enabled so the parity is always
      // predictable: the week of the switch is week 0 = صبح.
      const anchor = mode === 'rotating' ? dateKey(new Date()) : s.rotationAnchorDate;
      return { shiftMode: mode, rotationAnchorDate: anchor };
    });
    persist(get());
  },
  setThursdayOn: (v) => {
    set({ thursdayOn: v });
    persist(get());
  },
  setDaySubjects: (weekday, subjects) => {
    if (weekday < 0 || weekday > 6) return;
    set((s) => {
      const days = s.days.map((d, i) => (i === weekday ? subjects : d));
      return { days };
    });
    persist(get());
  },
  setAlarmEnabled: (v) => {
    set({ alarmEnabled: v });
    persist(get());
  },
  setAlarmTime: (v) => {
    if (!/^\d{2}:\d{2}$/.test(v)) return;
    set({ alarmTime: v });
    persist(get());
  },
  setNotifyEnabled: (v) => {
    set({ notifyEnabled: v });
    persist(get());
  },
  markFiredToday: (key) => {
    set({ lastFiredKey: key });
    persist(get());
  },
}));

/* ------------------------------------------------------------------ */
/* Pure shift logic (unit-tested)                                      */
/* ------------------------------------------------------------------ */

/** Whole weeks elapsed since the rotation anchor (floor; same day = 0). */
export function rotationWeekIndex(anchorKey: string, date: Date): number {
  const todayKey = dateKey(date);
  const gap = daysBetweenKeys(anchorKey, todayKey);
  if (gap < 0) return 0; // anchor in the future — treat as week 0
  return Math.floor(gap / 7);
}

/**
 * The effective shift for a given date, or null when that day is a
 * holiday: جمعه is always off; پنجشنبه follows `thursdayOn`.
 */
export function effectiveShift(s: Pick<ScheduleSettings, 'shiftMode' | 'rotationAnchorDate' | 'thursdayOn'>, date: Date): Shift | null {
  const weekday = persianWeekday(date);
  if (weekday === 6) return null; // جمعه — always a holiday
  if (weekday === 5 && !s.thursdayOn) return null; // پنجشنبه — off by default
  if (s.shiftMode === 'morning') return 'morning';
  if (s.shiftMode === 'afternoon') return 'afternoon';
  // rotating: even week → morning, odd week → afternoon
  return rotationWeekIndex(s.rotationAnchorDate, date) % 2 === 0 ? 'morning' : 'afternoon';
}

/** Subjects of a weekday index (guarded against bad indices). */
export function subjectsFor(s: ScheduleSettings, weekday: number): string[] {
  if (weekday < 0 || weekday > 6) return [];
  return s.days[weekday] ?? [];
}

/**
 * Which day the shift text should describe when the ALARM is scheduled the
 * evening before? Not needed — the alarm always describes TODAY (fires in
 * the morning of a school day). Parents can set any time they like.
 */
export function shiftSummaryForDate(s: ScheduleSettings, date: Date): { shift: Shift | null; subjects: string[] } {
  const shift = effectiveShift(s, date);
  return { shift, subjects: subjectsFor(s, persianWeekday(date)) };
}
