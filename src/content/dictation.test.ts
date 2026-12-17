import { describe, expect, it } from 'vitest';
import {
  DICTATION_WORDS,
  GRADE_LABELS,
  dictationAudioId,
  dictationWordsForGrade,
} from './dictation';
import { normalizePersian } from '../utils/persian';

describe('DICTATION_WORDS', () => {
  it('covers every grade 1..6 with 8 words each', () => {
    for (const grade of [1, 2, 3, 4, 5, 6] as const) {
      const words = dictationWordsForGrade(grade);
      expect(words).toHaveLength(8);
      for (const w of words) expect(w.grade).toBe(grade);
    }
  });

  it('has unique ids and unique words', () => {
    const ids = new Set(DICTATION_WORDS.map((w) => w.id));
    const words = new Set(DICTATION_WORDS.map((w) => w.word));
    expect(ids.size).toBe(DICTATION_WORDS.length);
    expect(words.size).toBe(DICTATION_WORDS.length);
  });

  it('every word is non-empty Persian text with a hint', () => {
    for (const w of DICTATION_WORDS) {
      expect(w.word.length).toBeGreaterThanOrEqual(2);
      expect(normalizePersian(w.word).length).toBeGreaterThan(0);
      expect(w.hint.length).toBeGreaterThan(5);
      expect(GRADE_LABELS[w.grade]).toBeTruthy();
    }
  });

  it('no ZWNJ inside words (tile exercise must stay clean)', () => {
    for (const w of DICTATION_WORDS) {
      expect(w.word.includes('\u200c')).toBe(false);
    }
  });

  it('distractors are letters that are NOT part of the word itself', () => {
    // A distractor equal to a needed letter would make the tile ambiguous.
    for (const w of DICTATION_WORDS) {
      const letters = new Set([...w.word]);
      for (const d of w.distractors) {
        expect(d.length).toBe(1);
        expect(letters.has(d)).toBe(false);
      }
      expect(new Set(w.distractors).size).toBe(w.distractors.length);
    }
  });

  it('audio ids are unique and map to a dict-<id> scheme', () => {
    const ids = new Set(DICTATION_WORDS.map((w) => dictationAudioId(w)));
    expect(ids.size).toBe(DICTATION_WORDS.length);
    for (const id of ids) expect(id.startsWith('dict-')).toBe(true);
  });
});
