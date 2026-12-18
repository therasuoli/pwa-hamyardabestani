import { describe, expect, it } from 'vitest';
import { audioClipText, chunkForSpeech, intToPersianWords, normalizeForSpeech } from './speech-text';

/**
 * The id→text registry is the backbone of the unified «صدای هوشمند»
 * pipeline: it lets every bundled clip be spoken with the natural AI voice
 * (services/speech.ts) while keeping the MP3 as the offline fallback. These
 * tests pin the mapping for every clip family, mirroring
 * scripts/generate-audio.py.
 */
describe('audioClipText', () => {
  it('maps letter names and example words', () => {
    expect(audioClipText('letter-alef')).toBe('اَلِف');
    expect(audioClipText('letter-be')).toBe('بِ');
    expect(audioClipText('word-alef')).toBe('آب');
    expect(audioClipText('letter-unknown')).toBeNull();
  });

  it('maps reading words by index', () => {
    expect(audioClipText('read-0')).not.toBeNull();
    expect(audioClipText('read-999')).toBeNull();
    expect(audioClipText('read-abc')).toBeNull();
  });

  it('maps numbers to Persian words', () => {
    expect(audioClipText('num-0')).toBe('صفر');
    expect(audioClipText('num-45')).toBe('چهل و پنج');
    expect(audioClipText('num-100')).toBe('صد');
    expect(audioClipText('num-1000')).toBe('هزار');
    expect(audioClipText('num-x')).toBeNull();
  });

  it('maps operators and quiz prompts verbatim', () => {
    expect(audioClipText('op-plus')).toBe('به‌اضافهٔ');
    expect(audioClipText('op-and')).toBe('و');
    expect(audioClipText('q-howmuch')).toBe('چند می‌شود؟');
    expect(audioClipText('prompt-count-dots')).toBe('چند نقطه می‌بینی؟');
    expect(audioClipText('prompt-choose-sum')).toBe('حاصل جمع را انتخاب کن');
    expect(audioClipText('prompt-listen')).toBe('گوش کن و حرف را پیدا کن');
    expect(audioClipText('prompt-dict-listen')).toBe('گوش کن و کلمه را بساز');
  });

  it('builds the per-letter prompt variants', () => {
    expect(audioClipText('prompt-find-letter-alef')).toBe('کدام حرف اَلِف است؟');
    expect(audioClipText('prompt-first-letter-alef')).toBe('حرف اولِ کلمهٔ آب کدام است؟');
    expect(audioClipText('prompt-find-letter-unknown')).toBeNull();
  });

  it('maps colors and shapes with their prompt variants', () => {
    expect(audioClipText('color-red')).not.toBeNull();
    expect(audioClipText('prompt-tap-color-red')).toBe(`روی رنگِ ${audioClipText('color-red')} بزن`);
    expect(audioClipText('shape-circle')).not.toBeNull();
    expect(audioClipText('prompt-find-shape-circle')).toBe(`شکلِ ${audioClipText('shape-circle')} را پیدا کن`);
    expect(audioClipText('color-unknown')).toBeNull();
    expect(audioClipText('shape-unknown')).toBeNull();
  });

  it('maps dictation words by id', () => {
    expect(audioClipText('dict-ketab')).toBe('کتاب');
    expect(audioClipText('dict-unknown')).toBeNull();
  });

  it('maps feedback and UI phrases verbatim', () => {
    expect(audioClipText('fx-praise-1')).toBe('آفرین!');
    expect(audioClipText('fx-try-1')).toBe('اشتباه شد، دوباره تلاش کن.');
    expect(audioClipText('fx-done')).toBe('آفرین! همه را درست جواب دادی.');
    expect(audioClipText('fx-welcome')).toBe('سلام! خوش آمدی. آماده‌ی یادگیری هستی؟');
    expect(audioClipText('fx-great')).toBe('تو یک ستاره گرفتی!');
  });

  it('returns null for unknown ids', () => {
    expect(audioClipText('totally-unknown')).toBeNull();
    expect(audioClipText('')).toBeNull();
  });
});

describe('speech-text helpers (moved from services/speech)', () => {
  it('normalizes text for the AI voice', () => {
    expect(normalizeForSpeech('من ۳ سیب دارم')).toBe('من سه سیب دارم');
    expect(normalizeForSpeech('آفرین 🎉')).toBe('آفرین');
  });

  it('spells numbers as Persian words', () => {
    expect(intToPersianWords(123)).toBe('صد و بیست و سه');
  });

  it('chunks long text without losing content', () => {
    expect(chunkForSpeech('سلام بر تو')).toEqual(['سلام بر تو']);
    expect(chunkForSpeech('')).toEqual([]);
  });
});
