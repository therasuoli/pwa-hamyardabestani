const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Convert Western (and Arabic-Indic) digits to Persian digits for display. */
export function toPersianDigits(value: number | string): string {
  const s = String(value);
  let out = '';
  for (const ch of s) {
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      out += PERSIAN_DIGITS[code - 48];
    } else {
      out += ch;
    }
  }
  return out;
}

/** Parse a string containing Persian / Arabic-Indic / Western digits into a number. */
export function fromPersianDigits(s: string): number {
  const normalized = s
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
  return Number(normalized);
}

/**
 * Normalize Persian text:
 * - Arabic Yeh (ي, U+064A) and Farsi Yeh variant (ى) → Persian Yeh (ی, U+06CC)
 * - Arabic Kaf (ك, U+0643) → Persian Kaf (ک, U+06A9)
 * - Arabic Teh Marbuta (ة) → Heh (ه)
 * - collapse repeated ZWNJ into one, trim the result.
 */
export function normalizePersian(input: string): string {
  return input
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/\u200c{2,}/g, '\u200c')
    .trim();
}

/** True when the character is one of the 32 letters of the Persian alphabet. */
export function isPersianLetter(ch: string): boolean {
  return /[\u0621-\u064A\u067E\u0686\u0698\u06A9\u06AF\u06CC]/.test(ch) && ch.length === 1;
}
