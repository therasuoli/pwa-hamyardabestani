/**
 * تاریخ شمسی (Jalali / Solar Hijri calendar) — pure, dependency-free utils.
 *
 * Implements the classic 33-year-cycle algorithm of jalaali-js (MIT,
 * Behrang Norouzinia) so conversions are exact for the whole modern era.
 * The app needs it for:
 *   - the daily Shamsi date line («برنامه کلاسی», home hero);
 *   - the weekly morning/afternoon rotation counter of the class schedule.
 *
 * All functions work on LOCAL time parts (the child's device timezone) —
 * "today" must be the day the child actually lives in.
 */

const JALALI_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

/** Persian weekdays indexed by the Persian week: 0 = شنبه … 6 = جمعه. */
export const PERSIAN_WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;

export interface JalaliDate {
  /** Jalali year, e.g. 1404 */
  jy: number;
  /** Jalali month, 1..12 (1 = فروردین) */
  jm: number;
  /** Jalali day of month, 1..29/30/31 */
  jd: number;
}

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

interface JalCalResult {
  /** 0 when the Jalali year IS a leap year; otherwise 1..4. */
  leap: number;
  /** Gregorian year of Farvardin the 1st. */
  gy: number;
  /** March day of Farvardin the 1st (20 or 21). */
  march: number;
}

/** The jalaali-js `jalCal` — break-point math of the 33-year cycles. */
function jalCal(jy: number): JalCalResult {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;

  if (jy < jp || jy >= breaks[bl - 1]) throw new Error(`invalid Jalali year ${jy}`);

  for (let i = 1; i < bl; i += 1) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

/** Gregorian (year, month, day) → Julian Day Number (jalaali-js `g2d`). */
function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

/** Julian Day Number → Gregorian (jalaali-js `d2g`). */
function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

/** Gregorian → Jalali. */
export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  const jdn = g2d(gy, gm, gd);
  const gyy = d2g(jdn).gy;
  const jy = gyy - 621;
  const r = jalCal(jy);
  let k = jdn - g2d(r.gy, 3, r.march);

  if (k >= 0) {
    if (k <= 185) {
      // months 1..6 have 31 days
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    // previous Jalali year; `r.leap === 1` means that year was leap
    const jyp = jy - 1;
    let kp = k + 179;
    if (r.leap === 1) kp += 1;
    return { jy: jyp, jm: 7 + div(kp, 30), jd: mod(kp, 30) + 1 };
  }
  // months 7..12 have 30 days
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

/** Jalali → Gregorian. */
export function toGregorian(jy: number, jm: number, jd: number): { gy: number; gm: number; gd: number } {
  const r = jalCal(jy);
  const jdn = g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  return d2g(jdn);
}

/** True when the Jalali year is a leap year (اسفند has 30 days). */
export function isJalaliLeap(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

/** Number of days in a Jalali month (1..12). */
export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeap(jy) ? 30 : 29;
}

/* ------------------------------------------------------------------ */
/* Date-object helpers (local time)                                    */
/* ------------------------------------------------------------------ */

/** Jalali date of a local Date. */
export function dateToJalali(date: Date): JalaliDate {
  return toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/**
 * Persian weekday index of a local Date: 0 = شنبه … 6 = جمعه.
 * (JS getDay(): Sat=6 → 0, Sun=0 → 1, … Fri=5 → 6.)
 */
export function persianWeekday(date: Date): number {
  return mod(date.getDay() + 1, 7);
}

/** Stable storage key of a local Date: 'YYYY-MM-DD' (Gregorian). */
export function dateKey(date: Date): string {
  const y = String(date.getFullYear()).padStart(4, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Parse a 'YYYY-MM-DD' key into a local Date (midnight). */
export function dateFromKey(key: string): Date {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`bad date key: ${key}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/** Whole days between two date keys (b − a; same key = 0). */
export function daysBetweenKeys(a: string, b: string): number {
  const utc = (key: string): number => {
    const d = dateFromKey(key);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  };
  return utc(b) - utc(a);
}

/** 'HH:MM' of a local Date (24 h). */
export function timeKey(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Persian formatting                                                  */
/* ------------------------------------------------------------------ */

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function fa(value: number | string): string {
  return String(value).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

/** «۲۸ آذر ۱۴۰۴» */
export function formatJalaliShort(date: Date): string {
  const { jy, jm, jd } = dateToJalali(date);
  return `${fa(jd)} ${JALALI_MONTHS[jm - 1]} ${fa(jy)}`;
}

/** «پنجشنبه ۲۸ آذر ۱۴۰۴» — the daily date line. */
export function formatJalaliLong(date: Date): string {
  return `${PERSIAN_WEEKDAYS[persianWeekday(date)]} ${formatJalaliShort(date)}`;
}

/** Jalali month name (1..12). */
export function jalaliMonthName(jm: number): string {
  return JALALI_MONTHS[jm - 1] ?? '';
}

/** Persian ordinal words for day numbers (used in the spoken schedule). */
export function jalaliOrdinalWord(jd: number): string {
  const ones = ['', 'یکم', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم', 'هفتم', 'هشتم', 'نهم'];
  const teens = ['دهم', 'یازدهم', 'دوازدهم', 'سیزدهم', 'چهاردهم', 'پانزدهم', 'شانزدهم', 'هفدهم', 'هجدهم', 'نوزدهم'];
  if (jd <= 0 || jd > 31) return fa(jd);
  if (jd === 20) return 'بیستم';
  if (jd === 30) return 'سی‌ام';
  if (jd === 31) return 'سی‌ویکم';
  if (jd < 10) return ones[jd];
  if (jd < 20) return teens[jd - 10];
  if (jd === 21) return 'بیست‌ویکم';
  if (jd === 22) return 'بیست‌ودوم';
  if (jd === 23) return 'بیست‌وسوم';
  if (jd === 24) return 'بیست‌وچهارم';
  if (jd === 25) return 'بیست‌وپنجم';
  if (jd === 26) return 'بیست‌وششم';
  if (jd === 27) return 'بیست‌وهفتم';
  if (jd === 28) return 'بیست‌وهشتم';
  return 'بیست‌ونهم';
}

/** Long Gregorian date in Persian («۱۹ دسامبر ۲۰۲۶») — for backups etc. */
export function formatGregorianPersian(date: Date): string {
  const GREGORIAN_MONTHS = [
    'ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر',
  ] as const;
  return `${fa(date.getDate())} ${GREGORIAN_MONTHS[date.getMonth()]} ${fa(date.getFullYear())}`;
}
