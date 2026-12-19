import { describe, expect, it } from 'vitest';
import { SCHOOL_BOOKS } from '../content/books';
import {
  buildBookContextPrompt,
  detectGradeInText,
  detectSubject,
  retrieveBookContext,
} from './tutor-rag';

/**
 * The RAG-lite contract: a child's free-form Persian question maps to the
 * OFFICIAL ministry textbook (never invented data), fully offline and
 * deterministic.
 */

describe('detectGradeInText', () => {
  it('finds the anchored grade word', () => {
    expect(detectGradeInText('کلاس سوم چند ضرب دارد؟')).toBe(3);
    expect(detectGradeInText('پایه پنجم علوم')).toBe(5);
    expect(detectGradeInText('برای کلاس ۶')).toBe(6);
  });

  it('finds «سوم دبستان» style phrasing', () => {
    expect(detectGradeInText('سوم دبستان فارسی')).toBe(3);
    expect(detectGradeInText('اول ابتدایی جمع')).toBe(1);
  });

  it('returns null when no grade is mentioned', () => {
    expect(detectGradeInText('چرا ستاره‌ها شب می‌درخشند؟')).toBeNull();
  });

  it('does not confuse «اول» outside a grade context', () => {
    // «اولین» is not «اول» + دبستان/ابتدایی and has no کلاس/پایه anchor.
    expect(detectGradeInText('اولین بار روی ماه')).toBeNull();
  });
});

describe('detectSubject', () => {
  it('detects math terms', () => {
    expect(detectSubject('مساحت مستطیل را چطور حساب کنم؟')).toBe('math');
    expect(detectSubject('جمع دو عدد')).toBe('math');
  });

  it('detects science terms', () => {
    expect(detectSubject('چرا ستاره‌ها شب می‌درخشند؟')).toBe('science');
    expect(detectSubject('جاذبه چیست')).toBe('science');
  });

  it('detects farsi and story questions', () => {
    expect(detectSubject('معنی واژه دوست')).toBe('farsi');
    expect(detectSubject('یک داستان کوتاه بگو')).toBe('farsi');
  });

  it('detects the more specific religious subjects first', () => {
    expect(detectSubject('سوره حمد چند آیه دارد؟')).toBe('quran');
    expect(detectSubject('چطور نماز بخوانیم؟')).toBe('hedieh');
  });

  it('returns null for questions outside the curriculum', () => {
    expect(detectSubject('سلام خوبی؟')).toBeNull();
    expect(detectSubject('')).toBeNull();
  });

  it('does not let «استان» hide inside «داستان»', () => {
    expect(detectSubject('یک داستان کوتاه بگو')).toBe('farsi');
  });
});

describe('retrieveBookContext', () => {
  it('maps a science question to the child’s actual science book', () => {
    const hit = retrieveBookContext('چرا ستاره‌ها شب می‌درخشند؟', 3);
    expect(hit).not.toBeNull();
    const found = hit as NonNullable<typeof hit>;
    expect(found.book.subject).toBe('science');
    expect(found.book.grade).toBe(3);
    expect(found.book.title).toBe('علوم تجربی (سوم)');
    expect(found.subjectName).toBe('علوم تجربی');
    // The in-repo offline PDF path must match the vendored book file.
    expect(found.localPath).toContain('/books/grade-3/C306.pdf');
  });

  it('a grade written in the question wins over the profile grade', () => {
    const hit = retrieveBookContext('ضرب کلاس چهارم', 2);
    const found = hit as NonNullable<typeof hit>;
    expect(found.book.grade).toBe(4);
    expect(found.book.subject).toBe('math');
  });

  it('adapts when the subject has no book in the child’s grade', () => {
    // خط تحریری books exist for grades 4-6 only; a grade-1 child gets the
    // nearest official handwriting book, clearly marked with its grade.
    const hit = retrieveBookContext('خوشنویسی را چطور بهتر کنم؟', 1);
    const found = hit as NonNullable<typeof hit>;
    expect(found.book.subject).toBe('handwriting');
    expect(found.book.grade).toBe(4);
    expect(found.grade).toBe(4);
  });

  it('returns null when the question names no subject', () => {
    expect(retrieveBookContext('سلام خوبی؟', 2)).toBeNull();
  });

  it('never returns a book that is not in the ministry table', () => {
    const hits = [
      'عدد و جمع',
      'داستان و شعر',
      'گیاه و حیوان',
      'سوره و آیه',
      'نقشه استان',
      'تفکر و پژوهش',
      'فناوری و مهارت',
      'انشا و نامه',
      'تحریری',
      'هدیه و دعا',
    ].map((q) => retrieveBookContext(q, 5));
    for (const hit of hits) {
      const found = hit as NonNullable<typeof hit>;
      expect(SCHOOL_BOOKS).toContainEqual(found.book);
    }
  });
});

describe('buildBookContextPrompt', () => {
  it('builds a teacher-style Persian context naming the book', () => {
    const hit = retrieveBookContext('چرا ستاره‌ها شب می‌درخشند؟', 3);
    const found = hit as NonNullable<typeof hit>;
    const prompt = buildBookContextPrompt(found);
    expect(prompt).toContain('پایه سوم');
    expect(prompt).toContain('علوم تجربی (سوم)');
    expect(prompt).toContain('وزارت آموزش‌وپرورش');
    expect(prompt).toContain('مثل معلم');
  });
});
