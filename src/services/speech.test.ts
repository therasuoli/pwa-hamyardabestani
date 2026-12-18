import { describe, expect, it } from 'vitest';
import { chunkForSpeech, intToPersianWords, normalizeForSpeech, SPEECH_CHUNK_MAX } from './speech';

/**
 * Pure-function tests for the «صدای هوشمند» pipeline (speech.ts).
 *
 * The garbled assistant voice of v0.7.0 came from speaking Persian with a
 * non-Persian engine; speech.ts fixes the voice path AND normalizes text
 * before speaking (Markdown/emoji are noise, digits are mispronounced).
 * These tests pin the normalization + chunking contract down.
 */
describe('normalizeForSpeech', () => {
  it('strips markdown symbols that a voice would read as noise', () => {
    expect(normalizeForSpeech('سلام! **دنیا** #آفرین')).toBe('سلام! دنیا آفرین');
    expect(normalizeForSpeech('```\ncode\n```')).toBe('');
  });

  it('removes emoji and pictographs entirely', () => {
    expect(normalizeForSpeech('🎉🎉')).toBe('');
    expect(normalizeForSpeech('آفرین 🎉 خوب بود 👏')).toBe('آفرین خوب بود');
  });

  it('turns every digit run into Persian words', () => {
    expect(normalizeForSpeech('من ۳ سیب دارم')).toBe('من سه سیب دارم');
    expect(normalizeForSpeech('۱۲۳')).toBe('صد و بیست و سه');
    expect(normalizeForSpeech('۵۰ امتیاز گرفتی')).toBe('پنجاه امتیاز گرفتی');
  });

  it('collapses whitespace', () => {
    expect(normalizeForSpeech('  یک \n دو  ')).toBe('یک دو');
  });
});

describe('intToPersianWords', () => {
  it('covers ones, teens, tens, hundreds and thousands', () => {
    expect(intToPersianWords(0)).toBe('صفر');
    expect(intToPersianWords(7)).toBe('هفت');
    expect(intToPersianWords(9)).toBe('نه');
    expect(intToPersianWords(13)).toBe('سیزده');
    expect(intToPersianWords(20)).toBe('بیست');
    expect(intToPersianWords(45)).toBe('چهل و پنج');
    expect(intToPersianWords(100)).toBe('صد');
    expect(intToPersianWords(300)).toBe('سیصد');
    expect(intToPersianWords(123)).toBe('صد و بیست و سه');
    expect(intToPersianWords(1000)).toBe('هزار');
    expect(intToPersianWords(2000)).toBe('دو هزار');
  });
});

describe('chunkForSpeech', () => {
  it('keeps short text as a single chunk and drops empty input', () => {
    expect(chunkForSpeech('سلام بر تو')).toEqual(['سلام بر تو']);
    expect(chunkForSpeech('')).toEqual([]);
  });

  it('splits long text at sentence boundaries without losing content', () => {
    const text = 'جمله‌ی اول این است. '.repeat(24).trim();
    const chunks = chunkForSpeech(text);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(SPEECH_CHUNK_MAX);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
  });

  it('hard-splits a single sentence longer than the cap at word boundaries', () => {
    const words = Array.from({ length: 60 }, (_, i) => `کلمه${i % 10}`).join(' ');
    const chunks = chunkForSpeech(words);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(SPEECH_CHUNK_MAX);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(words);
  });
});
