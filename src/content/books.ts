/**
 * کتاب‌های درسی رسمی — the official Iranian elementary textbooks.
 *
 * Source of truth: پایگاه کتاب‌های درسی وزارت آموزش‌وپرورش
 * (chap.oerp.ir — اداره کل نظارت بر نشر و توزیع مواد آموزشی), listing
 * «school-books» for grades 1-6 and the per-book pages that carry the
 * direct PDF of the ۱۴۰۵–۱۴۰۶ academic year.
 *
 * Since v1.2.0 the PDFs themselves live INSIDE this repository
 * (public/books/grade-<g>/C<code>.pdf — fetched with
 * scripts/fetch-books.sh from the ministry server) and the in-app reader
 * opens that local copy first: no external streaming, works offline
 * after the first open, always attributed. `pdfUrl` keeps the official
 * ministry URL as the source-of-truth link.
 */

export type BookSubjectId =
  | 'quran'
  | 'farsi'
  | 'negarsh'
  | 'math'
  | 'science'
  | 'social'
  | 'hedieh'
  | 'handwriting'
  | 'thinking'
  | 'work-tech';

export interface SchoolBook {
  /** Official book code on chap.oerp.ir (e.g. 103 = فارسی اول). */
  code: string;
  grade: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subject: BookSubjectId;
  /** Direct official PDF (year ۱۴۰۵–۱۴۰۶, ministry server). */
  pdfUrl: string;
  /** Official book detail page on chap.oerp.ir. */
  pageUrl: string;
}

export const BOOK_SOURCE_NAME = 'پایگاه کتاب‌های درسی وزارت آموزش‌وپرورش';
export const BOOK_SOURCE_URL = 'http://chap.oerp.ir/school-books';

const OERP = 'http://chap.oerp.ir';
const pdf = (folder: string, code: string): string =>
  `${OERP}/sites/default/files/lbooks/1405-1406/${folder}/C${code}.pdf`;
const page = (id: number): string => `${OERP}/books/${id}`;

export const SCHOOL_BOOKS: readonly SchoolBook[] = [
  /* ---- پایه اول ---- */
  { grade: 1, code: '101', title: 'آموزش قرآن (اول)', subject: 'quran', pdfUrl: pdf('8', '101'), pageUrl: page(14142) },
  { grade: 1, code: '103', title: 'فارسی (اول)', subject: 'farsi', pdfUrl: pdf('8', '103'), pageUrl: page(14143) },
  { grade: 1, code: '104', title: 'نگارش فارسی (اول)', subject: 'negarsh', pdfUrl: pdf('8', '104'), pageUrl: page(14144) },
  { grade: 1, code: '105', title: 'ریاضی (اول)', subject: 'math', pdfUrl: pdf('8', '105'), pageUrl: page(14145) },
  { grade: 1, code: '106', title: 'علوم تجربی (اول)', subject: 'science', pdfUrl: pdf('8', '106'), pageUrl: page(14146) },

  /* ---- پایه دوم ---- */
  { grade: 2, code: '201', title: 'آموزش قرآن (دوم)', subject: 'quran', pdfUrl: pdf('9', '201'), pageUrl: page(14147) },
  { grade: 2, code: '202', title: 'هدیه آسمان (دوم)', subject: 'hedieh', pdfUrl: pdf('9', '202'), pageUrl: page(14148) },
  { grade: 2, code: '203', title: 'فارسی (دوم)', subject: 'farsi', pdfUrl: pdf('9', '203'), pageUrl: page(14149) },
  { grade: 2, code: '204', title: 'نگارش فارسی (دوم)', subject: 'negarsh', pdfUrl: pdf('9', '204'), pageUrl: page(14150) },
  { grade: 2, code: '205', title: 'ریاضی (دوم)', subject: 'math', pdfUrl: pdf('9', '205'), pageUrl: page(14151) },
  { grade: 2, code: '206', title: 'علوم تجربی (دوم)', subject: 'science', pdfUrl: pdf('9', '206'), pageUrl: page(14152) },

  /* ---- پایه سوم ---- */
  { grade: 3, code: '301', title: 'آموزش قرآن (سوم)', subject: 'quran', pdfUrl: pdf('10', '301'), pageUrl: page(14155) },
  { grade: 3, code: '302', title: 'هدیه های آسمان (سوم)', subject: 'hedieh', pdfUrl: pdf('10', '302'), pageUrl: page(14156) },
  { grade: 3, code: '303', title: 'فارسی (سوم)', subject: 'farsi', pdfUrl: pdf('10', '303'), pageUrl: page(14157) },
  { grade: 3, code: '304', title: 'نگارش فارسی (سوم)', subject: 'negarsh', pdfUrl: pdf('10', '304'), pageUrl: page(14158) },
  { grade: 3, code: '305', title: 'ریاضی (سوم)', subject: 'math', pdfUrl: pdf('10', '305'), pageUrl: page(14159) },
  { grade: 3, code: '306', title: 'علوم تجربی (سوم)', subject: 'science', pdfUrl: pdf('10', '306'), pageUrl: page(14160) },
  { grade: 3, code: '307', title: 'مطالعات اجتماعی (سوم)', subject: 'social', pdfUrl: pdf('10', '307'), pageUrl: page(14161) },

  /* ---- پایه چهارم ---- */
  { grade: 4, code: '401', title: 'آموزش قرآن (چهارم)', subject: 'quran', pdfUrl: pdf('12', '401'), pageUrl: page(14164) },
  { grade: 4, code: '402', title: 'هدیه های آسمان (چهارم)', subject: 'hedieh', pdfUrl: pdf('12', '402'), pageUrl: page(14165) },
  { grade: 4, code: '403', title: 'فارسی (چهارم)', subject: 'farsi', pdfUrl: pdf('12', '403'), pageUrl: page(14166) },
  { grade: 4, code: '404', title: 'نگارش فارسی (چهارم)', subject: 'negarsh', pdfUrl: pdf('12', '404'), pageUrl: page(14167) },
  { grade: 4, code: '405', title: 'ریاضی (چهارم)', subject: 'math', pdfUrl: pdf('12', '405'), pageUrl: page(14168) },
  { grade: 4, code: '406', title: 'علوم تجربی (چهارم)', subject: 'science', pdfUrl: pdf('12', '406'), pageUrl: page(14169) },
  { grade: 4, code: '407', title: 'مطالعات اجتماعی (چهارم)', subject: 'social', pdfUrl: pdf('12', '407'), pageUrl: page(14170) },
  { grade: 4, code: '408', title: 'کتاب کار آموزش خط تحریری چهارم دبستان', subject: 'handwriting', pdfUrl: pdf('12', '408'), pageUrl: page(14171) },

  /* ---- پایه پنجم ---- */
  { grade: 5, code: '501', title: 'آموزش قرآن (پنجم)', subject: 'quran', pdfUrl: pdf('13', '501'), pageUrl: page(14174) },
  { grade: 5, code: '502', title: 'هدیه های آسمان (پنجم)', subject: 'hedieh', pdfUrl: pdf('13', '502'), pageUrl: page(14992) },
  { grade: 5, code: '503', title: 'فارسی (پنجم)', subject: 'farsi', pdfUrl: pdf('13', '503'), pageUrl: page(14175) },
  { grade: 5, code: '504', title: 'نگارش فارسی (پنجم)', subject: 'negarsh', pdfUrl: pdf('13', '504'), pageUrl: page(14176) },
  { grade: 5, code: '505', title: 'ریاضی (پنجم)', subject: 'math', pdfUrl: pdf('13', '505-New'), pageUrl: page(14177) },
  { grade: 5, code: '506', title: 'علوم تجربی (پنجم)', subject: 'science', pdfUrl: pdf('13', '506'), pageUrl: page(14178) },
  { grade: 5, code: '507', title: 'مطالعات اجتماعی (پنجم)', subject: 'social', pdfUrl: pdf('13', '507'), pageUrl: page(14179) },
  { grade: 5, code: '508', title: 'کتاب کار آموزش خط تحریری پنجم دبستان', subject: 'handwriting', pdfUrl: pdf('13', '508'), pageUrl: page(14180) },

  /* ---- پایه ششم ---- */
  { grade: 6, code: '601', title: 'آموزش قرآن (ششم)', subject: 'quran', pdfUrl: pdf('32', '601'), pageUrl: page(14183) },
  { grade: 6, code: '602', title: 'هدیه آسمان (ششم)', subject: 'hedieh', pdfUrl: pdf('32', '602'), pageUrl: page(14184) },
  { grade: 6, code: '603', title: 'فارسی (ششم)', subject: 'farsi', pdfUrl: pdf('32', '603'), pageUrl: page(14185) },
  { grade: 6, code: '604', title: 'نگارش فارسی (ششم)', subject: 'negarsh', pdfUrl: pdf('32', '604'), pageUrl: page(14186) },
  { grade: 6, code: '605', title: 'ریاضی (ششم)', subject: 'math', pdfUrl: pdf('32', '605'), pageUrl: page(14187) },
  { grade: 6, code: '606', title: 'علوم تجربی (ششم)', subject: 'science', pdfUrl: pdf('32', '606'), pageUrl: page(14188) },
  { grade: 6, code: '607', title: 'مطالعات اجتماعی (ششم)', subject: 'social', pdfUrl: pdf('32', '607'), pageUrl: page(14189) },
  { grade: 6, code: '608', title: 'کتاب کار آموزش خط تحریری ششم دبستان', subject: 'handwriting', pdfUrl: pdf('32', '608'), pageUrl: page(14190) },
  { grade: 6, code: '612', title: 'تفکر و پژوهش (ششم)', subject: 'thinking', pdfUrl: pdf('32', '612'), pageUrl: page(14191) },
  { grade: 6, code: '617', title: 'کار و فناوری (ششم)', subject: 'work-tech', pdfUrl: pdf('32', '617'), pageUrl: page(14192) },
];

/** Books of one grade, in the canonical subject order. */
export function booksForGrade(grade: number): SchoolBook[] {
  return SCHOOL_BOOKS.filter((b) => b.grade === grade).sort(
    (a, b) => SUBJECT_ORDER.indexOf(a.subject) - SUBJECT_ORDER.indexOf(b.subject),
  );
}

/**
 * In-repository copy of a book: public/books/grade-<g>/C<code>.pdf is
 * committed to this GitHub repository and served with the app itself
 * (GitHub Pages), so a book works offline after its first open — the
 * service worker caches it on first use. The official chap.oerp.ir URL
 * stays in `pdfUrl` as the always-current source of truth.
 */
export function bookLocalPath(book: Pick<SchoolBook, 'grade' | 'code'>): string {
  return `${import.meta.env.BASE_URL}books/grade-${book.grade}/C${book.code}.pdf`;
}

/** Look a book up by its official code (used by the reader route). */
export function bookByCode(code: string): SchoolBook | null {
  return SCHOOL_BOOKS.find((b) => b.code === code) ?? null;
}

/** Subject display metadata shared by the books and دروس sections. */
export interface SubjectMeta {
  id: BookSubjectId;
  name: string;
  /** Tailwind classes for the icon tile (soft bg / solid chip). */
  bg: string;
  chip: string;
  /** The TabIcon name of the subject's modern icon. */
  icon: string;
}

/** Canonical ordering + display names of the elementary subjects. */
export const SUBJECT_ORDER: readonly BookSubjectId[] = [
  'farsi',
  'math',
  'science',
  'social',
  'hedieh',
  'quran',
  'negarsh',
  'handwriting',
  'thinking',
  'work-tech',
];

export const SUBJECT_META: Record<BookSubjectId, SubjectMeta> = {
  farsi: { id: 'farsi', name: 'فارسی', bg: 'bg-indigo-50', chip: 'bg-indigo-100 text-indigo-600', icon: 'farsi' },
  math: { id: 'math', name: 'ریاضی', bg: 'bg-emerald-50', chip: 'bg-emerald-100 text-emerald-600', icon: 'math' },
  science: { id: 'science', name: 'علوم تجربی', bg: 'bg-teal-50', chip: 'bg-teal-100 text-teal-600', icon: 'science' },
  social: { id: 'social', name: 'مطالعات اجتماعی', bg: 'bg-amber-50', chip: 'bg-amber-100 text-amber-600', icon: 'social' },
  hedieh: { id: 'hedieh', name: 'هدیه‌های آسمان', bg: 'bg-sky-50', chip: 'bg-sky-100 text-sky-600', icon: 'hedieh' },
  quran: { id: 'quran', name: 'آموزش قرآن', bg: 'bg-green-50', chip: 'bg-green-100 text-green-600', icon: 'quran' },
  negarsh: { id: 'negarsh', name: 'نگارش', bg: 'bg-rose-50', chip: 'bg-rose-100 text-rose-600', icon: 'negarsh' },
  handwriting: { id: 'handwriting', name: 'خط تحریری', bg: 'bg-orange-50', chip: 'bg-orange-100 text-orange-600', icon: 'handwriting' },
  thinking: { id: 'thinking', name: 'تفکر و پژوهش', bg: 'bg-violet-50', chip: 'bg-violet-100 text-violet-600', icon: 'thinking' },
  'work-tech': { id: 'work-tech', name: 'کار و فناوری', bg: 'bg-cyan-50', chip: 'bg-cyan-100 text-cyan-600', icon: 'work-tech' },
};

export function subjectName(id: BookSubjectId): string {
  return SUBJECT_META[id].name;
}
