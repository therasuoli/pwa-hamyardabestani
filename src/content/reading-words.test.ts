import { describe, expect, it } from 'vitest';
import { READING_AUDIO_COUNT, READING_WORDS } from './reading-words';

describe('READING_WORDS dataset', () => {
  it('has unique words', () => {
    expect(new Set(READING_WORDS.map((w) => w.word)).size).toBe(READING_WORDS.length);
  });

  it('every word has a non-empty hint', () => {
    for (const w of READING_WORDS) {
      expect(w.hint.trim().length, w.word).toBeGreaterThan(0);
    }
  });

  it('grew to 40 practice words in v0.5.0', () => {
    expect(READING_WORDS.length).toBe(40);
  });

  it('the first READING_AUDIO_COUNT entries keep their order (read-*.mp3 index alignment)', () => {
    // These 16 words were recorded as read-0.mp3 … read-15.mp3. Reordering
    // them would make the speaker buttons play the wrong word.
    const original16 = [
      'مادر',
      'آب',
      'نان',
      'ماه',
      'کتاب',
      'گل',
      'دریا',
      'پرنده',
      'ماهی',
      'سیب',
      'توپ',
      'درخت',
      'شهر',
      'معلم',
      'مداد',
      'زهره',
    ];
    expect(READING_WORDS.slice(0, READING_AUDIO_COUNT).map((w) => w.word)).toEqual(original16);
    expect(READING_AUDIO_COUNT).toBe(16);
  });
});
