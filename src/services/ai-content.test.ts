import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  DIFFICULTY_LABELS,
  loadAiDictation,
  parseAiDictationWords,
  parseAiQuizReply,
  parseAiTip,
  saveAiDictation,
  type AiDifficulty,
} from './ai-content';

/**
 * The AI pipelines must be bullet-proof: everything a language model
 * returns is parsed and strictly validated before it can reach a child.
 * Part 1 pins the dictation-word contract (since v0.8), part 2 pins the
 * per-section quiz validation added in v1.0 — math answers are recomputed,
 * alphabet answers are checked against the prompt's letter, color answers
 * against the bundled color table; the model can never inject a wrong
 * answer.
 */

/* ------------------------------------------------------------------ */
/* Part 1 — dictation words                                            */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Part 2 — per-section AI quizzes with difficulty                     */
/* ------------------------------------------------------------------ */

const OK_MATH = JSON.stringify({
  questions: [
    { prompt: 'حاصل را پیدا کن', display: '۱۲ + ۷', options: ['۱۹', '۱۸', '۲۰', '۲۱'], answerIndex: 0, hint: 'یکان‌ها' },
    { prompt: 'حاصل را پیدا کن', display: '۹ × ۶', options: ['۵۴', '۵۵', '۵۳', '۵۶'], answerIndex: 0, hint: 'جدول ضرب' },
    { prompt: 'حاصل را پیدا کن', display: '۲۰ - ۵', options: ['۱۵', '۱۶', '۱۴', '۱۷'], answerIndex: 0, hint: 'بشمار' },
    { prompt: 'حاصل را پیدا کن', display: '۲۴ ÷ ۶', options: ['۴', '۳', '۵', '۶'], answerIndex: 0, hint: 'تقسیم' },
  ],
});

describe('parseAiQuizReply — math', () => {
  it('accepts arithmetically correct questions and recomputes the answer', () => {
    const qs = parseAiQuizReply('math', 'medium', OK_MATH);
    expect(qs).not.toBeNull();
    expect(qs?.length).toBe(4);
    expect(qs?.[0].display).toBe('۱۲ + ۷');
    expect(qs?.[0].options[qs![0].answerIndex]).toBe('۱۹');
    expect(qs?.[1].skill).toBe('multiplication');
    expect(qs?.[3].skill).toBe('division');
    // every question is spoken through the unified AI speaker
    for (const q of qs ?? []) expect(q.speakText).toBeTruthy();
  });

  it('DROPS a question whose answerIndex contradicts the real arithmetic', () => {
    const bad = JSON.stringify({
      questions: [
        { prompt: 'حاصل را پیدا کن', display: '۱۲ + ۷', options: ['۱۹', '۱۸', '۲۰', '۲۱'], answerIndex: 1, hint: 'غلط عمدی' },
        { prompt: 'حاصل را پیدا کن', display: '۹ × ۶', options: ['۵۴', '۵۵', '۵۳', '۵۶'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۲۰ - ۵', options: ['۱۵', '۱۶', '۱۴', '۱۷'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۲۴ ÷ ۶', options: ['۴', '۳', '۵', '۶'], answerIndex: 0, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('math', 'medium', bad);
    expect(qs).not.toBeNull();
    expect(qs?.length).toBe(3); // the wrong one is dropped
    for (const q of qs ?? []) expect(q.display).not.toBe('۱۲ + ۷');
  });

  it('rejects non-numeric options and division with remainder', () => {
    const bad = JSON.stringify({
      questions: [
        { prompt: 'حاصل را پیدا کن', display: '۲ + ۲', options: ['چهار', '۳', '۵', '۱'], answerIndex: 0, hint: 'حروف' },
        { prompt: 'حاصل را پیدا کن', display: '۲۵ ÷ ۶', options: ['۴', '۳', '۵', '۶'], answerIndex: 0, hint: 'باقی‌مانده' },
        { prompt: 'حاصل را پیدا کن', display: '۱۰ + ۵', options: ['۱۵', '۱۶', '۱۴', '۱۷'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۷ + ۲', options: ['۹', '۸', '۱۰', '۱۱'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۶ + ۳', options: ['۹', '۸', '۱۰', '۱۱'], answerIndex: 0, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('math', 'medium', bad);
    expect(qs).not.toBeNull();
    expect(qs?.length).toBe(3);
    for (const q of qs ?? []) {
      expect(q.display).not.toBe('۲ + ۲');
      expect(q.display).not.toBe('۲۵ ÷ ۶');
    }
  });
});

describe('parseAiQuizReply — alphabet', () => {
  const ok = JSON.stringify({
    questions: [
      { prompt: 'کدام کلمه با حرف «ب» شروع می‌شود؟', options: ['باران', 'سیب', 'درخت', 'گل'], answerIndex: 0, hint: 'سرنخ' },
      { prompt: 'کدام کلمه با حرف «س» شروع می‌شود؟', options: ['سیب', 'باران', 'درخت', 'گل'], answerIndex: 0, hint: 'سرنخ' },
      { prompt: 'کدام کلمه با حرف «م» شروع می‌شود؟', options: ['مدرسه', 'باران', 'درخت', 'گل'], answerIndex: 0, hint: 'سرنخ' },
    ],
  });

  it('accepts questions where only the answer starts with the letter', () => {
    const qs = parseAiQuizReply('alphabet', 'easy', ok);
    expect(qs).not.toBeNull();
    expect(qs?.length).toBe(3);
    expect(qs?.[0].prompt).toContain('«ب»');
  });

  it('drops questions where a distractor also matches the letter', () => {
    const bad = JSON.stringify({
      questions: [
        { prompt: 'کدام کلمه با حرف «س» شروع می‌شود؟', options: ['سیب', 'سوزن', 'درخت', 'گل'], answerIndex: 0, hint: 'دو تا درست' },
        { prompt: 'کدام کلمه با حرف «م» شروع می‌شود؟', options: ['مدرسه', 'باران', 'درخت', 'گل'], answerIndex: 0, hint: 'درست' },
        { prompt: 'کدام کلمه با حرف «د» شروع می‌شود؟', options: ['درخت', 'باران', 'گل', 'ماه'], answerIndex: 0, hint: 'درست' },
        { prompt: 'کدام کلمه با حرف «گ» شروع می‌شود؟', options: ['گل', 'باران', 'درخت', 'ماه'], answerIndex: 0, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('alphabet', 'easy', bad);
    expect(qs?.length).toBe(3);
    for (const q of qs ?? []) expect(q.prompt).not.toContain('«س»');
  });
});

describe('parseAiQuizReply — reading', () => {
  const ok = JSON.stringify({
    questions: [
      { prompt: 'حرف گم‌شده‌ی این کلمه کدام است؟', display: 'کت_ب', options: ['ا', 'ی', 'و', 'م'], answerIndex: 0, hint: 'سرنخ' },
      { prompt: 'حرف گم‌شده‌ی این کلمه کدام است؟', display: 'مدر_ه', options: ['س', 'ز', 'و', 'ب'], answerIndex: 0, hint: 'سرنخ' },
      { prompt: 'حرف گم‌شده‌ی این کلمه کدام است؟', display: 'در_خت', options: ['ا', 'ی', 'و', 'ب'], answerIndex: 0, hint: 'سرنخ' },
      { prompt: 'حرف گم‌شده‌ی این کلمه کدام است؟', display: 'باران', options: ['ن', 'ت', 'و', 'م'], answerIndex: 0, hint: 'کلمه بی حرف گم؟ باید رد شود' },
    ],
  });

  it('accepts valid missing-letter items and drops malformed ones', () => {
    // the last item has NO blank → dropped by the shape check
    const qs = parseAiQuizReply('reading', 'medium', ok);
    expect(qs?.length).toBe(3);
  });

  it('rejects Latin letters inside options', () => {
    const bad = JSON.stringify({
      questions: [
        { prompt: 'حرف گم‌شده', display: 'کت_ب', options: ['a', 'ی', 'و', 'م'], answerIndex: 0, hint: 'لاتین' },
        { prompt: 'حرف گم‌شده', display: 'مدر_ه', options: ['س', 'ز', 'و', 'ب'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حرف گم‌شده', display: 'در_خت', options: ['ا', 'ی', 'و', 'ب'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حرف گم‌شده', display: 'بارا_', options: ['ن', 'ت', 'و', 'م'], answerIndex: 0, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('reading', 'medium', bad);
    expect(qs?.length).toBe(3);
  });
});

describe('parseAiQuizReply — colors', () => {
  const ok = JSON.stringify({
    questions: [
      { prompt: 'کدام گزینه رنگ «قرمز» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 1, hint: 'رنگ سیب' },
      { prompt: 'کدام گزینه رنگ «آبی» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 0, hint: 'رنگ آسمان' },
      { prompt: 'کدام گزینه رنگ «سبز» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 2, hint: 'رنگ چمن' },
    ],
  });

  it('accepts real color names and attaches swatches', () => {
    const qs = parseAiQuizReply('colors', 'easy', ok);
    expect(qs?.length).toBe(3);
    expect(qs?.[0].optionKind).toBe('color');
    expect(qs?.[0].optionMedia?.[1]).toBe('#ef4444'); // قرمز from the bundled table
  });

  it('drops unknown color names (hallucinated colors)', () => {
    const bad = JSON.stringify({
      questions: [
        { prompt: 'کدام گزینه رنگ «فیروزه‌ای» است؟', options: ['آبی', 'فیروزه‌ای', 'سبز', 'زرد'], answerIndex: 1, hint: 'ساختگی' },
        { prompt: 'کدام گزینه رنگ «آبی» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 0, hint: 'درست' },
        { prompt: 'کدام گزینه رنگ «سبز» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 2, hint: 'درست' },
        { prompt: 'کدام گزینه رنگ «زرد» است؟', options: ['آبی', 'قرمز', 'سبز', 'زرد'], answerIndex: 3, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('colors', 'easy', bad);
    expect(qs?.length).toBe(3);
    for (const q of qs ?? []) expect(q.prompt).not.toContain('فیروزه‌ای');
  });
});

describe('parseAiQuizReply — robustness', () => {
  it('accepts fenced ```json replies', () => {
    const fenced = '```json\n' + OK_MATH + '\n```';
    const qs = parseAiQuizReply('math', 'medium', fenced);
    expect(qs?.length).toBe(4);
  });

  it('returns null for garbage, empty lists and tiny lists', () => {
    expect(parseAiQuizReply('math', 'medium', 'سلام! سؤالی ندارم')).toBeNull();
    expect(parseAiQuizReply('math', 'medium', '{"questions":[]}')).toBeNull();
    expect(parseAiQuizReply('math', 'medium', '{"questions":[{"prompt":"فقط یکی","options":["۱","۲","۳"],"answerIndex":0,"hint":"کم"}]}')).toBeNull();
  });

  it('rejects schema violations (duplicate options, bad answerIndex)', () => {
    const dup = JSON.stringify({
      questions: [
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۱', options: ['۲', '۲', '۳', '۴'], answerIndex: 0, hint: 'تکراری' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۲', options: ['۳', '۴', '۵', '۶'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۳', options: ['۴', '۵', '۶', '۷'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۴', options: ['۵', '۶', '۷', '۸'], answerIndex: 0, hint: 'درست' },
      ],
    });
    const qs = parseAiQuizReply('math', 'medium', dup);
    expect(qs?.length).toBe(3);

    const oob = JSON.stringify({
      questions: [
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۱', options: ['۲', '۳', '۴'], answerIndex: 5, hint: 'بیرون بازه' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۲', options: ['۳', '۴', '۵', '۶'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۳', options: ['۴', '۵', '۶', '۷'], answerIndex: 0, hint: 'درست' },
        { prompt: 'حاصل را پیدا کن', display: '۱ + ۴', options: ['۵', '۶', '۷', '۸'], answerIndex: 0, hint: 'درست' },
      ],
    });
    expect(parseAiQuizReply('math', 'medium', oob)?.length).toBe(3);
  });
});

describe('DIFFICULTY_LABELS', () => {
  it('labels the three levels in Persian', () => {
    const levels: AiDifficulty[] = ['easy', 'medium', 'hard'];
    expect(levels.map((l) => DIFFICULTY_LABELS[l])).toEqual(['آسان', 'متوسط', 'سخت']);
  });
});

describe('parseAiTip — the daily teacher message', () => {
  const GOOD =
    '{"tip":"سلام سارا جان! امروز ریاضی داری؛ ده تا جمع ساده با خودت تمرین کن و ستاره بگیر."}';

  it('accepts a valid fenced or plain reply', () => {
    expect(parseAiTip(GOOD)).toContain('ریاضی');
    expect(parseAiTip('```json\n' + GOOD + '\n```')).toContain('ریاضی');
  });

  it('rejects too-short, too-long and non-JSON replies', () => {
    expect(parseAiTip('{"tip":"سلام"}')).toBeNull();
    expect(parseAiTip('{"tip":"' + 'x'.repeat(300) + '"}')).toBeNull();
    expect(parseAiTip('متاسفم، نمی‌توانم')).toBeNull();
    expect(parseAiTip('')).toBeNull();
  });

  it('rejects replies whose tip is not a string', () => {
    expect(parseAiTip('{"tip":42}')).toBeNull();
    expect(parseAiTip('{"tip":null}')).toBeNull();
  });
});
