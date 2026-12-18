import { describe, expect, it } from 'vitest';
import { SCHOOL_BOOKS } from './books';
import { ALL_GRADES, GRADE_NAMES, PRACTICE_LABELS, PRACTICE_ROUTES, subjectsForGrade } from './curriculum';

/**
 * Regression tests for «بخش دروس اضافه کن … تمام بخش ها بر حسب درس ها
 * بهینه کن». Every grade lists its subjects with curriculum topics and the
 * matching official textbook; practice targets map to real routes.
 */

describe('dross (subjects per grade)', () => {
  it('has subjects for every grade 1..6', () => {
    for (const grade of ALL_GRADES) {
      const subjects = subjectsForGrade(grade);
      expect(subjects.length, `grade ${grade}`).toBeGreaterThan(0);
    }
  });

  it('always lists فارسى and رياضى first for every grade', () => {
    for (const grade of ALL_GRADES) {
      const subjects = subjectsForGrade(grade);
      expect(subjects[0].id).toBe('farsi');
      expect(subjects[1].id).toBe('math');
    }
  });

  it('every subject has non-empty topics and at least one practice target', () => {
    for (const grade of ALL_GRADES) {
      for (const s of subjectsForGrade(grade)) {
        expect(s.topics.length, `${grade}/${s.id}`).toBeGreaterThan(0);
        for (const t of s.topics) expect(t.length).toBeGreaterThan(2);
        expect(s.practice.length, `${grade}/${s.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('subjects that have a ministry book carry its code, title and PDF', () => {
    for (const grade of ALL_GRADES) {
      for (const s of subjectsForGrade(grade)) {
        if (s.book) {
          const official = SCHOOL_BOOKS.find((b) => b.code === s.book?.code);
          expect(official, `grade ${grade} subject ${s.id}`).toBeDefined();
          expect(official?.title).toBe(s.book.title);
          expect(official?.pdfUrl).toBe(s.book.pdfUrl);
          expect(official?.subject).toBe(s.id);
        }
      }
    }
  });

  it('core subjects (farsi/math/science) always have their official book', () => {
    for (const grade of ALL_GRADES) {
      const subjects = subjectsForGrade(grade);
      for (const id of ['farsi', 'math', 'science'] as const) {
        const s = subjects.find((x) => x.id === id);
        expect(s, `grade ${grade} ${id}`).toBeDefined();
        expect(s?.book).not.toBeNull();
      }
    }
  });

  it('practice targets map to real app routes with Persian labels', () => {
    for (const grade of ALL_GRADES) {
      for (const s of subjectsForGrade(grade)) {
        for (const target of s.practice) {
          expect(PRACTICE_ROUTES[target]).toMatch(/^\//);
          expect(PRACTICE_LABELS[target].length).toBeGreaterThan(1);
        }
      }
    }
  });

  it('grade names are the Persian ordinals اول تا ششم', () => {
    expect(GRADE_NAMES[1]).toBe('اول');
    expect(GRADE_NAMES[6]).toBe('ششم');
  });
});
