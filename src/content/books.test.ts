import { describe, expect, it } from 'vitest';
import {
  SCHOOL_BOOKS,
  booksForGrade,
  bookByCode,
  bookLocalPath,
  SUBJECT_META,
  SUBJECT_ORDER,
  type BookSubjectId,
} from './books';
import { MODULE_TILE_GRADIENTS } from '../components/ui/TabIcon';

/**
 * Regression tests for «بخش کتاب ها از لینک رسمی داخل اپ وارد کن».
 *
 * The books data was scraped from the ministry site chap.oerp.ir
 * (school-books listing + per-book pages). These tests pin the contract:
 * every grade 1-6 covered, core subjects always present, official PDF
 * URLs well-formed, no duplicate codes.
 */

describe('official school books (chap.oerp.ir)', () => {
  it('covers every grade from 1 to 6', () => {
    for (const grade of [1, 2, 3, 4, 5, 6]) {
      expect(booksForGrade(grade).length, `grade ${grade}`).toBeGreaterThan(0);
    }
  });

  it('has at least فارسى، رياضى و علوم in every grade', () => {
    for (const grade of [1, 2, 3, 4, 5, 6]) {
      const subjects = booksForGrade(grade).map((b) => b.subject);
      expect(subjects).toContain('farsi');
      expect(subjects).toContain('math');
      expect(subjects).toContain('science');
    }
  });

  it('matches the official grade book-counts (5/6/7/8/8/10 books)', () => {
    expect(booksForGrade(1)).toHaveLength(5);
    expect(booksForGrade(2)).toHaveLength(6);
    expect(booksForGrade(3)).toHaveLength(7);
    expect(booksForGrade(4)).toHaveLength(8);
    expect(booksForGrade(5)).toHaveLength(8);
    expect(booksForGrade(6)).toHaveLength(10);
    expect(SCHOOL_BOOKS).toHaveLength(44);
  });

  it('مطالعات اجتماعی appears from grade 3 onward (official curriculum)', () => {
    expect(booksForGrade(1).map((b) => b.subject)).not.toContain('social');
    expect(booksForGrade(2).map((b) => b.subject)).not.toContain('social');
    for (const grade of [3, 4, 5, 6]) {
      expect(booksForGrade(grade).map((b) => b.subject)).toContain('social');
    }
  });

  it('book codes are unique and match their grade prefix', () => {
    const codes = SCHOOL_BOOKS.map((b) => b.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const book of SCHOOL_BOOKS) {
      expect(book.code.startsWith(String(book.grade))).toBe(true);
    }
  });

  it('every PDF URL points at the official ministry server for the current year', () => {
    for (const book of SCHOOL_BOOKS) {
      expect(book.pdfUrl).toMatch(/^http:\/\/chap\.oerp\.ir\/sites\/default\/files\/lbooks\/1405-1406\/\d+\/C\d+(-New)?\.pdf$/);
      expect(book.pageUrl).toMatch(/^http:\/\/chap\.oerp\.ir\/books\/\d+$/);
    }
  });

  it('every book has an in-repository copy path (public/books/grade-<g>/)', () => {
    const base = import.meta.env.BASE_URL ?? '/';
    for (const book of SCHOOL_BOOKS) {
      // BASE_URL is the Pages sub-path in production (/pwa-hamyardabestani/)
      // and '/' in dev — the local copy always sits right after it.
      expect(bookLocalPath(book)).toBe(`${base}books/grade-${book.grade}/C${book.code}.pdf`);
      expect(bookLocalPath(book).endsWith(`/books/grade-${book.grade}/C${book.code}.pdf`)).toBe(true);
    }
  });

  it('the reader lookup finds books by official code', () => {
    const farsi1 = bookByCode('103');
    expect(farsi1).not.toBeNull();
    expect(farsi1?.title).toBe('فارسی (اول)');
    expect(bookByCode('999')).toBeNull();
  });

  it('each subject has display metadata and a valid icon name', () => {
    for (const id of SUBJECT_ORDER as readonly BookSubjectId[]) {
      const meta = SUBJECT_META[id];
      expect(meta.name.length).toBeGreaterThan(1);
      expect(meta.icon).toBe(id);
      expect(meta.chip).toMatch(/^bg-/);
    }
  });

  it('every subject icon resolves to a real gradient tile (no blank icons)', () => {
    for (const id of SUBJECT_ORDER as readonly BookSubjectId[]) {
      expect(MODULE_TILE_GRADIENTS[SUBJECT_META[id].icon as keyof typeof MODULE_TILE_GRADIENTS], `subject ${id}`).toBeTruthy();
    }
  });

  it('books are listed in the canonical subject order', () => {
    const order = SUBJECT_ORDER;
    for (const grade of [1, 2, 3, 4, 5, 6]) {
      const subjects = booksForGrade(grade).map((b) => b.subject);
      const ranks = subjects.map((s) => order.indexOf(s));
      const sorted = [...ranks].sort((a, b) => a - b);
      expect(ranks, `grade ${grade}`).toEqual(sorted);
    }
  });
});
