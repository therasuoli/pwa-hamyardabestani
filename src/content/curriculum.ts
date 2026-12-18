/**
 * دروس — the subjects (curriculum) layer that ties everything together.
 *
 * For every grade (۱ تا ۶) it lists the official elementary subjects, the
 * matching ministry textbook (see content/books.ts), the core topics of
 * that grade's curriculum, and the app modules the child can practice
 * that subject with. The AI teacher (دانشیار هوشمند) uses the same data
 * so its generated questions come from the child's REAL books and topics,
 * the way a classroom teacher would assign them.
 */

import { SCHOOL_BOOKS, SUBJECT_META, type BookSubjectId, type SchoolBook, type SubjectMeta } from './books';
import type { Grade } from '../types';

/** App routes a subject's practice button leads to (teacher-style drill). */
export type PracticeTarget =
  | 'alphabet'
  | 'reading'
  | 'dictation'
  | 'handwriting'
  | 'math'
  | 'colors'
  | 'assistant';

interface SubjectEntry {
  /** Short, curriculum-level topics of THIS grade — grounded, not invented. */
  topics: readonly string[];
  /** Where to practice inside the app (first item is the primary drill). */
  practice: readonly PracticeTarget[];
}

export interface GradeSubject {
  id: BookSubjectId;
  meta: SubjectMeta;
  topics: readonly string[];
  practice: readonly PracticeTarget[];
  /** The ministry textbook of this grade for this subject, when one exists. */
  book: Pick<SchoolBook, 'code' | 'title' | 'pdfUrl'> | null;
}

/**
 * The topic pools follow the official curriculum outlines of the Iranian
 * elementary school (سازمان پژوهش و برنامه‌ریزی آموزشی) at chapter level.
 */
const CURRICULUM: Record<Grade, Partial<Record<BookSubjectId, SubjectEntry>>> = {
  1: {
    farsi: {
      topics: ['خواندن و نوشتن حروف الفبای فارسی', 'کلمه‌های تکرارشونده', 'جمله‌های کوتاه', 'گفت‌وگو و گوش دادن'],
      practice: ['alphabet', 'reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['شمارش عددها تا ۱۰۰', 'جمع و تفریق اعداد تا ۲۰', 'شناخت شکل‌ها', 'مقایسه و مرتب‌سازی'],
      practice: ['math', 'colors'],
    },
    science: {
      topics: ['بدن ما و حواس پنج‌گانه', 'جانوران اطراف ما', 'گیاهان', 'آب و هوا'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['سوره‌های کوتاه', 'آداب و توصیه‌های ساده'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['نوشتن حروف با خط تحریری', 'نوشتن کلمه‌های آشنا'],
      practice: ['handwriting'],
    },
  },
  2: {
    farsi: {
      topics: ['واژه‌های تازه و جمله‌سازی', 'خواندن داستان کوتاه', 'معنی واژه‌ها', 'گوش دادن و بازگویی'],
      practice: ['reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['عددها تا ۱۰۰۰', 'جمع و تفریق با دهگان', 'مقدمه‌ی ضرب', 'اندازه‌گیری طول و پول'],
      practice: ['math'],
    },
    science: {
      topics: ['آب و هوای زمین', 'دنیای سنگ‌ها', 'جانوران و زندگی آن‌ها', 'بدن و سلامت'],
      practice: ['assistant'],
    },
    hedieh: {
      topics: ['پیام‌های خداوند', 'احکام ساده', 'داستان‌های خوبی و بدی'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['خواندن سوره‌ها', 'آداب قرآن'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['نوشتن جمله با خط تحریری', 'رونویسی متن کوتاه'],
      practice: ['handwriting'],
    },
  },
  3: {
    farsi: {
      topics: ['خواندن متن و درک مطلب', 'واژه‌آموزی و هم‌خانواده‌ها', 'اسم و فعل در جمله', 'انشای کوتاه'],
      practice: ['reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['ضرب اعداد', 'تقسیم بدون باقی‌مانده', 'اندازه‌گیری طول، جرم و زمان', 'شکل‌های هندسی', 'جدول‌های ساده'],
      practice: ['math'],
    },
    science: {
      topics: ['حرکت و مکان', 'جانوران و زیستگاه‌ها', 'آب و هوا', 'بدن انسان'],
      practice: ['assistant'],
    },
    social: {
      topics: ['خانواده', 'روستا و شهر', 'محیط اطراف ما', 'فرهنگ و ملیت'],
      practice: ['assistant'],
    },
    hedieh: {
      topics: ['پیام‌های آسمان', 'عبادت و احکام', 'الگوهای خوبی'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['سوره‌های پایه‌ی سوم', 'معنی واژه‌های قرآن'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['انشا و رویدادنویسی', 'خط تحریری جمله‌ها'],
      practice: ['handwriting'],
    },
  },
  4: {
    farsi: {
      topics: ['حکایت و داستان‌خوانی', 'واژه‌آموزی پیشرفته', 'فعل و صفت در جمله', 'انشا و نگارش گزارش'],
      practice: ['reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['عددهای چندرقمی', 'ضرب و تقسیم بلند', 'مقدمه‌ی کسرها', 'زاویه و شکل‌ها', 'آمار و نمودار'],
      practice: ['math'],
    },
    science: {
      topics: ['جانداران و محیط زیست', 'زمین و مواد', 'نیرو و حرکت', 'بدن انسان'],
      practice: ['assistant'],
    },
    social: {
      topics: ['استان من', 'وطن ایران', 'تاریخ محلی', 'منابع طبیعی'],
      practice: ['assistant'],
    },
    hedieh: {
      topics: ['پیام‌های خداوند', 'احکام و عبادت‌ها', 'اخلاق و رفتار'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['سوره‌های پایه‌ی چهارم', 'داستان‌های قرآنی'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['نامه‌نگاری', 'انشای توصیفی'],
      practice: ['handwriting'],
    },
    handwriting: {
      topics: ['خط تحریری زیبا', 'سرمشق‌نویسی'],
      practice: ['handwriting'],
    },
  },
  5: {
    farsi: {
      topics: ['متن‌های علمی و ادبی', 'فاعل و مفعول', 'معنی واژه‌ها و جمله‌سازی', 'انشا و گزارش‌نویسی'],
      practice: ['reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['کسرها و عددهای ترکیبی', 'عددهای اعشاری', 'ضرب و تقسیم عددها', 'زاویه و چندضلعی‌ها', 'آمار و احتمال'],
      practice: ['math'],
    },
    science: {
      topics: ['بدن انسان', 'مواد و تغییرات', 'زمین و انرژی', 'جانداران'],
      practice: ['assistant'],
    },
    social: {
      topics: ['ایران و همسایگان', 'مهاجرت آریایی‌ها', 'حکومت‌های باستانی ایران', 'جغرافیای ایران'],
      practice: ['assistant'],
    },
    hedieh: {
      topics: ['پیام‌های خداوند', 'احکام', 'الگوهای زندگی'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['سوره‌های پایه‌ی پنجم', 'قرائت و ترجمه'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['انشای استدلالی', 'خلاصه‌نویسی'],
      practice: ['handwriting'],
    },
    handwriting: {
      topics: ['خط تحریری پیشرفته', 'سرمشق‌نویسی'],
      practice: ['handwriting'],
    },
  },
  6: {
    farsi: {
      topics: ['ادبیات و متن‌خوانی پیشرفته', 'دستور زبان (جمله و اجزای آن)', 'واژه‌آموزی', 'انشا و مقاله‌نویسی کوتاه'],
      practice: ['reading', 'dictation', 'handwriting'],
    },
    math: {
      topics: ['نسبت و تناسب', 'درصد', 'عمل‌های چهارگانه روی عددها', 'هندسه و اندازه‌گیری', 'آمار و احتمال'],
      practice: ['math'],
    },
    science: {
      topics: ['بدن انسان و مغز', 'جانداران و رده‌بندی', 'زمین و کیهان', 'مواد و تغییرات'],
      practice: ['assistant'],
    },
    social: {
      topics: ['ایران پس از اسلام', 'جغرافیای ایران', 'فرهنگ و هنر ایران', 'شهروندی و مسئولیت'],
      practice: ['assistant'],
    },
    hedieh: {
      topics: ['پیام‌های آسمان', 'احکام و عبادت', 'اخلاق اجتماعی'],
      practice: ['assistant'],
    },
    quran: {
      topics: ['سوره‌های پایه‌ی ششم', 'مفاهیم قرآن'],
      practice: ['assistant'],
    },
    negarsh: {
      topics: ['انشای خلاق', 'نامه‌های اداری ساده'],
      practice: ['handwriting'],
    },
    handwriting: {
      topics: ['خط تحریری روان', 'سرمشق‌نویسی'],
      practice: ['handwriting'],
    },
    thinking: {
      topics: ['پرسشگری', 'مشاهده و آزمایش', 'تصمیم‌گیری و حل مسئله'],
      practice: ['assistant'],
    },
    'work-tech': {
      topics: ['ایمنی در کار', 'ابزار و ساخت', 'کارهای خلاق خانه'],
      practice: ['assistant'],
    },
  },
};

const GRADES: readonly Grade[] = [1, 2, 3, 4, 5, 6];

/** Subjects of one grade in canonical subject order, joined with their textbook. */
export function subjectsForGrade(grade: Grade): GradeSubject[] {
  const gradeBooks = SCHOOL_BOOKS.filter((b) => b.grade === grade);
  const entries = CURRICULUM[grade] ?? {};
  const list: GradeSubject[] = [];
  for (const [subjectId, entry] of Object.entries(entries)) {
    if (!entry) continue;
    const id = subjectId as BookSubjectId;
    const book = gradeBooks.find((b) => b.subject === id) ?? null;
    list.push({
      id,
      meta: SUBJECT_META[id],
      topics: entry.topics,
      practice: entry.practice,
      book: book ? { code: book.code, title: book.title, pdfUrl: book.pdfUrl } : null,
    });
  }
  return list.sort((a, b) => subjectsOrder(a.id) - subjectsOrder(b.id));
}

function subjectsOrder(id: BookSubjectId): number {
  const order: BookSubjectId[] = ['farsi', 'math', 'science', 'social', 'hedieh', 'quran', 'negarsh', 'handwriting', 'thinking', 'work-tech'];
  return order.indexOf(id);
}

/** Grade label («اول» … «ششم») used by grade selectors. */
export const GRADE_NAMES: Record<Grade, string> = {
  1: 'اول',
  2: 'دوم',
  3: 'سوم',
  4: 'چهارم',
  5: 'پنجم',
  6: 'ششم',
};

export const ALL_GRADES = GRADES;

/** Route of each practice target (the subjects page links these). */
export const PRACTICE_ROUTES: Record<PracticeTarget, string> = {
  alphabet: '/alphabet',
  reading: '/reading',
  dictation: '/dictation',
  handwriting: '/handwriting',
  math: '/math',
  colors: '/colors',
  assistant: '/assistant',
};

export const PRACTICE_LABELS: Record<PracticeTarget, string> = {
  alphabet: 'الفبا',
  reading: 'خواندن',
  dictation: 'املا',
  handwriting: 'خط‌نویسی',
  math: 'تمرین ریاضی',
  colors: 'رنگ‌ها',
  assistant: 'پرسش از دانشیار',
};
