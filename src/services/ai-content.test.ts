import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  loadAiDictation,
  parseAiDictationWords,
  saveAiDictation,
} from './ai-content';

/**
 * The AI word pipeline must be bullet-proof: everything a language model
 * returns is parsed and strictly validated before it can reach a child.
 * These tests pin down the exact contract of parseAiDictationWords and the
 * session storage round-trip.
 */

const VALID_REPLY = JSON.stringify({
  words: [
    { word: 'مدرسه', hint: 'جای درس خواندن', distractors: ['س', 'ز'] },
    { word: 'کتاب', hint: 'داستان در آن است', distractors: ['ط', 'پ'] },
    { word: 'دوستی', hint: 'همدلی با دیگران', distractors: ['ت', 'ظ'] },
    { word: 'باران', hint: 'از ابر می‌بارد', distractors: ['پ', 'ز'] },
  ],
});

describe('parseAiDictationWords', () => {
  it('parses a clean JSON reply into quiz-ready words', () => {
    const words = parseAiDictationWords(VALID_REPLY, 3);
    expect(words).not.toBeNull();
    expect(words?.length).toBe(4);
    expect(words?.[0]).toMatchObject({ word: 'مدرسه', grade: 3, distractors: ['س', 'ز'] });
    expect(words?.[0]?.id.startsWith('ai-3-')).toBe(true);
  });

  it('tolerates ```json fences and surrounding chatter', () => {
    const messy = 'بفرمایید:\n```json\n' + VALID_REPLY + '\n```\nموفق باشید';
    expect(parseAiDictationWords(messy, 1)?.length).toBe(4);
  });

  it('rejects words with spaces or half-spaces (tiles must be letters)', () => {
    const reply = JSON.stringify({
      words: [
        { word: 'کتابخانه', hint: 'جای کتاب', distractors: ['ب', 'ک'] },
        { word: 'دو دانا', hint: 'با فاصله', distractors: ['ت', 'ط'] },
        { word: 'خورشید\u200cتاب', hint: 'نیم‌فاصله دارد', distractors: ['ت', 'س'] },
        { word: 'مدرسه', hint: 'جای درس', distractors: ['س', 'ز'] },
        { word: 'کتاب', hint: 'داستان در آن است', distractors: ['ط', 'پ'] },
        { word: 'دوستی', hint: 'همدلی با دیگران', distractors: ['ت', 'ظ'] },
      ],
    });
    const words = parseAiDictationWords(reply, 2);
    expect(words?.map((w) => w.word)).toEqual(['کتابخانه', 'مدرسه', 'کتاب', 'دوستی']);
  });

  it('drops words whose distractors are not single letters (strict contract)', () => {
    const reply = JSON.stringify({
      words: [
        { word: 'مدرسه', hint: 'جای درس', distractors: ['سلام', 'پرداخت'] },
        { word: 'کتاب', hint: 'داستان', distractors: ['ط', 'پ'] },
        { word: 'دوستی', hint: 'همدلی', distractors: ['ت', 'ظ'] },
        { word: 'باران', hint: 'از ابر', distractors: ['پ', 'ز'] },
        { word: 'سحر', hint: 'صبح اول', distractors: ['ص', 'س'] },
      ],
    });
    const words = parseAiDictationWords(reply, 1);
    expect(words?.map((w) => w.word)).toEqual(['کتاب', 'دوستی', 'باران', 'سحر']);
  });

  it('returns null on broken JSON or missing words', () => {
    expect(parseAiDictationWords('این متن JSON نیست', 1)).toBeNull();
    expect(parseAiDictationWords('{"words":[]}', 1)).toBeNull();
    expect(parseAiDictationWords('{"oops":true}', 1)).toBeNull();
  });

  it('returns null when fewer than 4 usable words remain', () => {
    const reply = JSON.stringify({
      words: [
        { word: 'مدرسه', hint: 'جای درس', distractors: ['س', 'ز'] },
        { word: 'کتاب', hint: 'داستان', distractors: ['ط', 'پ'] },
      ],
    });
    expect(parseAiDictationWords(reply, 1)).toBeNull();
  });
});

describe('ai dictation session storage', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });
  afterEach(() => {
    sessionStorage.clear();
  });

  it('round-trips AI words through the session', () => {
    const words = parseAiDictationWords(VALID_REPLY, 4)!;
    saveAiDictation(words);
    const loaded = loadAiDictation(4);
    expect(loaded?.map((w) => w.word)).toEqual(words.map((w) => w.word));
    expect(loaded?.[0]?.grade).toBe(4);
  });

  it('returns null for corrupted or absent storage', () => {
    expect(loadAiDictation(1)).toBeNull();
    sessionStorage.setItem('hamyar.ai-dictation', '{{{not json');
    expect(loadAiDictation(1)).toBeNull();
    sessionStorage.setItem('hamyar.ai-dictation', JSON.stringify({ words: [{ word: 'x' }] }));
    expect(loadAiDictation(1)).toBeNull();
  });
});
