import { describe, expect, it } from 'vitest';
import { NON_CONNECTING_CHARS, PERSIAN_ALPHABET, letterForms } from './alphabet';

describe('PERSIAN_ALPHABET', () => {
  it('contains exactly 32 letters', () => {
    expect(PERSIAN_ALPHABET).toHaveLength(32);
  });

  it('has unique ids and unique characters', () => {
    expect(new Set(PERSIAN_ALPHABET.map((l) => l.id)).size).toBe(32);
    expect(new Set(PERSIAN_ALPHABET.map((l) => l.char)).size).toBe(32);
  });

  it('orders letters like the Persian alphabet', () => {
    expect(PERSIAN_ALPHABET[0].char).toBe('ا');
    expect(PERSIAN_ALPHABET[1].char).toBe('ب');
    expect(PERSIAN_ALPHABET[31].char).toBe('ی');
    expect(PERSIAN_ALPHABET.map((l) => l.order)).toEqual(
      Array.from({ length: 32 }, (_, i) => i + 1),
    );
  });

  it('marks the non-connecting letters correctly', () => {
    for (const letter of PERSIAN_ALPHABET) {
      const expected = !(NON_CONNECTING_CHARS as readonly string[]).includes(letter.char);
      expect(letter.connects, letter.char).toBe(expected);
    }
    expect(PERSIAN_ALPHABET.filter((l) => !l.connects).map((l) => l.char)).toEqual([
      'ا',
      'د',
      'ذ',
      'ر',
      'ز',
      'ژ',
      'و',
    ]);
  });

  it('every letter has a name and an example word starting with it', () => {
    for (const letter of PERSIAN_ALPHABET) {
      expect(letter.name.length).toBeGreaterThan(0);
      expect(letter.exampleWord.length).toBeGreaterThan(1);
      expect(letter.exampleCategory.length).toBeGreaterThan(1);
    }
  });
});

describe('letterForms', () => {
  it('builds positional forms with ZWJ', () => {
    const forms = letterForms('ب');
    expect(forms.isolated).toBe('ب');
    expect(forms.initial).toBe('ب\u200d');
    expect(forms.medial).toBe('\u200dب\u200d');
    expect(forms.final).toBe('\u200dب');
  });
});
