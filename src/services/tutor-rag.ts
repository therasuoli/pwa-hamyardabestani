/**
 * «دانشیار بر پایه کتاب درسی» — deterministic textbook retrieval (RAG-lite).
 *
 * The user proposed RAGFlow for «questions based on the textbooks».
 * RAGFlow itself is a Python/Docker SERVER — it can never run inside a
 * static GitHub Pages PWA (documented in docs/OPEN_SOURCE_AI.md). But the
 * RAG *pattern* can run fully client-side, offline and free:
 *
 *   question → detect (grade, subject) from the Persian text
 *            → pick the matching OFFICIAL textbook of that grade
 *              (src/content/books.ts — chap.oerp.ir, vendored in-repo)
 *            → inject a teacher-style context block into the tutor prompt
 *            → show a «کتاب مرتبط» card that opens the book in-app.
 *
 * This file is PURE (no network, no models, no state) so it is fully
 * unit-testable and always works offline. It never invents book data:
 * every book here comes from the ministry-sourced SCHOOL_BOOKS table.
 */

import { bookLocalPath, booksForGrade, type SchoolBook, type BookSubjectId } from '../content/books';

/* ------------------------------------------------------------------ */
/* Grade detection                                                     */
/* ------------------------------------------------------------------ */

const GRADE_WORDS: ReadonlyArray<readonly [string, number]> = [
  ['اول', 1],
  ['دوم', 2],
  ['سوم', 3],
  ['چهارم', 4],
  ['پنجم', 5],
  ['ششم', 6],
];

const PERSIAN_DIGIT_GRADE: Record<string, number> = {
  '۱': 1,
  '۲': 2,
  '۳': 3,
  '۴': 4,
  '۵': 5,
  '۶': 6,
};

/** Normalize ي/ك and strip ZWNJ so keyword matching is deterministic. */
function normalizeForMatch(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * The child's grade mentioned IN the question («کلاس سوم»، «پایه ۵»).
 * Returns null when the question does not name a grade.
 */
export function detectGradeInText(question: string): number | null {
  const text = normalizeForMatch(question);
  const words = new Map(GRADE_WORDS.map(([word, grade]) => [word, grade] as const));
  const anchor = /(?:کلاس|پایه)\s*([^\s،.]+|اول|دوم|سوم|چهارم|پنجم|ششم)/g;
  for (const match of text.matchAll(anchor)) {
    const token = match[1] ?? '';
    const named = words.get(token);
    if (named) return named;
    const digit = PERSIAN_DIGIT_GRADE[token];
    if (digit) return digit;
  }
  // «سوم دبستان» / «اول ابتدایی» without the کلاس/پایه anchor.
  const school = /(اول|دوم|سوم|چهارم|پنجم|ششم)\s*(?:دبستان|ابتدایی)/;
  const schoolMatch = school.exec(text);
  if (schoolMatch) return words.get(schoolMatch[1]) ?? null;
  return null;
}

/* ------------------------------------------------------------------ */
/* Subject detection                                                   */
/* ------------------------------------------------------------------ */

/**
 * Weighted Persian keywords per subject. Weights: 2 = the subject name
 * itself or a term that is unique to it; 1 = a softer hint. Kept small
 * and predictable so a child's short question matches honestly — the
 * detector never pretends to be a semantic model.
 */
const SUBJECT_KEYWORDS: Record<BookSubjectId, ReadonlyArray<readonly [string, number]>> = {
  math: [
    ['ریاضی', 2],
    ['جمع', 2],
    ['تفریق', 2],
    ['ضرب', 2],
    ['تقسیم', 2],
    ['عدد', 2],
    ['کسر', 2],
    ['اعشار', 2],
    ['هندسه', 2],
    ['مساحت', 2],
    ['محیط', 2],
    ['زاویه', 2],
    ['جدول', 1],
    ['شکل', 1],
    ['درصد', 2],
    ['متقارن', 1],
    ['قطر', 1],
  ],
  science: [
    ['علوم', 2],
    ['تجربی', 2],
    ['گیاه', 2],
    ['حیوان', 2],
    ['بدن', 2],
    ['قلب', 2],
    ['خون', 1],
    ['ستاره', 2],
    ['خورشید', 2],
    ['ماه', 1],
    ['زمین', 1],
    ['جاذبه', 2],
    ['فضا', 2],
    ['هوا', 1],
    ['باران', 1],
    ['برق', 1],
    ['مغناطیس', 2],
    ['دانه', 1],
    ['ریشه', 1],
    ['سنگ', 1],
    ['آتشفشان', 2],
    ['سوسک', 1],
    ['پروانه', 1],
    ['تقویم', 1],
    ['فصل', 1],
  ],
  farsi: [
    ['فارسی', 2],
    ['املا', 2],
    ['واژه', 2],
    ['جمله', 2],
    ['داستان', 2],
    ['شعر', 2],
    ['حکایت', 2],
    ['همخوان', 2],
    ['واکه', 2],
    ['متن', 1],
    ['معنی', 2],
    ['مترادف', 2],
    ['متضاد', 2],
    ['فعل', 2],
    ['فاعل', 2],
    ['مفعول', 2],
    ['ضمیر', 2],
    ['صفت', 2],
    ['خواندن', 1],
    ['نوشتن', 1],
    ['کلمه', 1],
  ],
  negarsh: [
    ['نگارش', 2],
    ['انشا', 2],
    ['نویسی', 2],
    ['نامه', 2],
    ['گزارش', 2],
  ],
  social: [
    ['مطالعات', 2],
    ['اجتماعی', 2],
    ['شهرداری', 2],
    ['کشور', 2],
    ['استان', 2],
    ['روستا', 2],
    ['شهروند', 2],
    ['نقشه', 2],
    ['تاریخ', 1],
    ['فرهنگ', 1],
  ],
  hedieh: [
    ['هدیه', 2],
    ['آسمان', 2],
    ['دعا', 2],
    ['نماز', 2],
    ['روزه', 2],
    ['پیامبر', 2],
    ['اذان', 2],
    ['خدا', 1],
  ],
  quran: [
    ['قرآن', 2],
    ['سوره', 2],
    ['آیه', 2],
    ['تلاوت', 2],
    ['جزء', 1],
  ],
  handwriting: [
    ['تحریری', 2],
    ['خوشنویسی', 2],
    ['خوشخطی', 2],
  ],
  thinking: [
    ['تفکر', 2],
    ['پژوهش', 2],
    ['تحقیق', 2],
    ['پروژه', 2],
  ],
  'work-tech': [
    ['فناوری', 2],
    ['مهارت', 1],
  ],
};

/** Subjects ordered so the most specific ones win ties (canonical order). */
const SUBJECT_PRIORITY: readonly BookSubjectId[] = [
  'quran',
  'hedieh',
  'handwriting',
  'negarsh',
  'thinking',
  'work-tech',
  'social',
  'science',
  'math',
  'farsi',
];

/**
 * The subject a free-form Persian question is most likely about.
 * Deterministic keyword scoring (no model download, works offline);
 * returns null when no keyword appears at all.
 *
 * Matching is token-based: «داستان» must NOT match the keyword «استان»
 * that hides inside it, while light affix tolerance still lets
 * «ریاضی‌ها» match «ریاضی» (ZWNJ is stripped by normalizeForMatch).
 */
export function detectSubject(question: string): BookSubjectId | null {
  const tokens = tokensOf(question);
  let best: BookSubjectId | null = null;
  let bestScore = 0;
  for (const subject of SUBJECT_PRIORITY) {
    let score = 0;
    for (const [keyword, weight] of SUBJECT_KEYWORDS[subject]) {
      const kw = normalizeForMatch(keyword);
      const hit = tokens.some((token) => tokenMatches(token, kw));
      if (hit) score += weight;
    }
    if (score > bestScore) {
      bestScore = score;
      best = subject;
    }
  }
  return best;
}

/** Split normalized text into whole-word tokens (letters/digits only). */
function tokensOf(text: string): string[] {
  return normalizeForMatch(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Whole-token match with light PREFIX tolerance («ریاضیها» → «ریاضی»).
 * Prefix-only on purpose: «داستان» ends with «استان», so suffix tolerance
 * would resurrect exactly the false positive this matcher avoids. */
function tokenMatches(token: string, keyword: string): boolean {
  if (token === keyword) return true;
  if (keyword.length < 3) return false; // short keywords need exact match
  return token.startsWith(keyword);
}

/* ------------------------------------------------------------------ */
/* Book selection                                                      */
/* ------------------------------------------------------------------ */

/** The book of `subject` closest to `grade` (exact match preferred). */
function closestBook(subject: BookSubjectId, grade: number | null): SchoolBook | null {
  if (grade !== null) {
    const exact = booksForGrade(grade).find((b) => b.subject === subject);
    if (exact) return exact;
  }
  // The subject may not exist in this grade (e.g. خط تحریری exists 4-6,
  // تفکر و پژوهش only grade 6) — take the grade nearest to the child's.
  const all = collectBooks(subject);
  if (all.length === 0) return null;
  if (grade === null) return all[0]; // lowest grade that teaches it
  return all.reduce((nearest, book) =>
    Math.abs(book.grade - grade) < Math.abs(nearest.grade - grade) ? book : nearest,
  );
}

/** Every official book of one subject across grades 1-6 (sorted by grade). */
function collectBooks(subject: BookSubjectId): SchoolBook[] {
  const found: SchoolBook[] = [];
  for (const grade of [1, 2, 3, 4, 5, 6]) {
    for (const book of booksForGrade(grade)) {
      if (book.subject === subject) found.push(book);
    }
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Public retrieval API                                                */
/* ------------------------------------------------------------------ */

export interface RetrievedBook {
  book: SchoolBook;
  /** In-repo offline PDF path (works after first open via SW cache). */
  localPath: string;
  /** Persian subject display name, e.g. «علوم تجربی». */
  subjectName: string;
  /** Grade actually used (may differ from the child's when adapted). */
  grade: number;
}

/**
 * Retrieve the textbook context for a tutor question. `studentGrade` is
 * the active profile's grade (or null when unknown); a grade written in
 * the question always wins. Returns null when the question does not
 * clearly belong to a school subject.
 */
export function retrieveBookContext(question: string, studentGrade: number | null): RetrievedBook | null {
  const subject = detectSubject(question);
  if (!subject) return null;
  const grade = detectGradeInText(question) ?? studentGrade;
  const book = closestBook(subject, grade);
  if (!book) return null;
  return {
    book,
    localPath: bookLocalPath(book),
    subjectName: subjectDisplayName(subject),
    grade: book.grade,
  };
}

function subjectDisplayName(subject: BookSubjectId): string {
  const names: Record<BookSubjectId, string> = {
    farsi: 'فارسی',
    math: 'ریاضی',
    science: 'علوم تجربی',
    social: 'مطالعات اجتماعی',
    hedieh: 'هدیه‌های آسمان',
    quran: 'آموزش قرآن',
    negarsh: 'نگارش',
    handwriting: 'خط تحریری',
    thinking: 'تفکر و پژوهش',
    'work-tech': 'کار و فناوری',
  };
  return names[subject];
}

/**
 * The Persian context block injected into the tutor's system prompt —
 * «مثل یک معلم رفتار کن» grounded in the child's actual textbook.
 */
export function buildBookContextPrompt(retrieved: RetrievedBook): string {
  const gradeWord = gradeWordOf(retrieved.grade);
  return [
    `دانش‌آموز پایه ${gradeWord} دبستان است.`,
    `پرسش او به درس «${retrieved.subjectName}» مربوط است؛ مثل معلمِ همان پایه جواب بده.`,
    `پاسخ را مطابق کتاب رسمی «${retrieved.book.title}» (وزارت آموزش‌وپرورش، پایه ${gradeWord}) بده و اگر مناسب بود به درسِ کتاب ارجاع بده.`,
  ].join(' ');
}

function gradeWordOf(grade: number): string {
  return GRADE_WORDS[grade - 1]?.[0] ?? String(grade);
}
