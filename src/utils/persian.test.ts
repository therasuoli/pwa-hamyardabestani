import { describe, expect, it } from 'vitest';
import { fromPersianDigits, isPersianLetter, normalizePersian, toPersianDigits } from './persian';

describe('toPersianDigits', () => {
  it('converts Western digits', () => {
    expect(toPersianDigits('123')).toBe('۱۲۳');
    expect(toPersianDigits(0)).toBe('۰');
  });

  it('leaves non-digit characters untouched', () => {
    expect(toPersianDigits('a+b=5')).toBe('a+b=۵');
  });
});

describe('fromPersianDigits', () => {
  it('parses Persian digits', () => {
    expect(fromPersianDigits('۱۲۳')).toBe(123);
    expect(fromPersianDigits('۰')).toBe(0);
  });

  it('parses Arabic-Indic digits', () => {
    expect(fromPersianDigits('٤٥')).toBe(45);
  });
});

describe('normalizePersian', () => {
  it('replaces Arabic Yeh with Persian Yeh', () => {
    expect(normalizePersian('دتي')).toBe('دتی');
  });

  it('replaces Arabic Kaf with Persian Kaf', () => {
    expect(normalizePersian('كتاب')).toBe('کتاب');
  });

  it('replaces Teh Marbuta with Heh', () => {
    expect(normalizePersian('مدرسة')).toBe('مدرسه');
  });

  it('collapses repeated ZWNJ and trims', () => {
    expect(normalizePersian('  می\u200c\u200c\u200cخورم ')).toBe('می\u200cخورم');
  });
});

describe('isPersianLetter', () => {
  it('accepts Persian-specific letters', () => {
    expect(isPersianLetter('پ')).toBe(true);
    expect(isPersianLetter('گ')).toBe(true);
    expect(isPersianLetter('ی')).toBe(true);
  });

  it('rejects non-letters', () => {
    expect(isPersianLetter('3')).toBe(false);
    expect(isPersianLetter('بب')).toBe(false);
  });
});
