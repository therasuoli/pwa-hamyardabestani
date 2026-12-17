import type { Grade } from '../types';

export interface DictationWord {
  id: string;
  word: string;
  /** کوتاه و روان — برای «راهنما می‌خواهم». */
  hint: string;
  grade: Grade;
  /**
   * حروف مزاحم: حرف‌هایی که بچه‌ها معمولاً به‌جای حرف درست می‌گذارند
   * (ب/پ، س/ص، ز/ض، غ/ق …). در آزمون کنار حروف کلمه کشیده می‌شوند.
   */
  distractors: string[];
}

/**
 * واژه‌نامه‌ی املا — اصل و دست‌نویس، با املای بررسی‌شده.
 * کلمه‌ها بدون نیم‌فاصله (ZWNJ) هستند تا چیدن حروف روی کاشی‌ها تمیز بماند.
 */
export const DICTATION_WORDS: DictationWord[] = [
  // ---------------- پایه اول ----------------
  { id: 'ab', word: 'آب', hint: 'نوشیدنی شفاف و حیاتی', grade: 1, distractors: ['پ', 'ت'] },
  { id: 'mah', word: 'ماه', hint: 'شب‌ها در آسمان می‌درخشد', grade: 1, distractors: ['ن', 'پ'] },
  { id: 'nan', word: 'نان', hint: 'از نانوایی می‌گیریم', grade: 1, distractors: ['م', 'ت'] },
  { id: 'gol', word: 'گل', hint: 'بو دارد و در باغ می‌روید', grade: 1, distractors: ['ک', 'ج'] },
  { id: 'tup', word: 'توپ', hint: 'گرد است و با آن بازی می‌کنیم', grade: 1, distractors: ['ط', 'ب'] },
  { id: 'sib', word: 'سیب', hint: 'میوه‌ای سرخ یا سبز', grade: 1, distractors: ['ص', 'پ'] },
  { id: 'baba', word: 'بابا', hint: 'پدر ما', grade: 1, distractors: ['پ', 'ت'] },
  { id: 'dast', word: 'دست', hint: 'پنج انگشت دارد', grade: 1, distractors: ['ص', 'ذ'] },

  // ---------------- پایه دوم ----------------
  { id: 'mader', word: 'مادر', hint: 'کسی که به ما محبت می‌کند', grade: 2, distractors: ['ن', 'پ'] },
  { id: 'ketab', word: 'کتاب', hint: 'داستان و عکس در آن است', grade: 2, distractors: ['ط', 'پ'] },
  { id: 'derakht', word: 'درخت', hint: 'بلند است و برگ دارد', grade: 2, distractors: ['ذ', 'ص'] },
  { id: 'parande', word: 'پرنده', hint: 'بال دارد و پرواز می‌کند', grade: 2, distractors: ['ب', 'ح'] },
  { id: 'darya', word: 'دریا', hint: 'آب بزرگ و موج‌دار', grade: 2, distractors: ['ض', 'ئ'] },
  { id: 'mahi', word: 'ماهی', hint: 'در آب زندگی می‌کند', grade: 2, distractors: ['ن', 'ص'] },
  { id: 'moallem', word: 'معلم', hint: 'در مدرسه به ما درس می‌دهد', grade: 2, distractors: ['غ', 'ن'] },
  { id: 'shahr', word: 'شهر', hint: 'خیابان و خانه‌هایش زیاد است', grade: 2, distractors: ['ص', 'ح'] },

  // ---------------- پایه سوم ----------------
  { id: 'dost', word: 'دوست', hint: 'هم‌بازی و هم‌درد ما', grade: 3, distractors: ['ذ', 'ط'] },
  { id: 'khorshid', word: 'خورشید', hint: 'روزها نور می‌دهد', grade: 3, distractors: ['ق', 'ص'] },
  { id: 'baghche', word: 'باغچه', hint: 'گل‌های کوچک در آن می‌روید', grade: 3, distractors: ['ق', 'ج'] },
  { id: 'danesh', word: 'دانش', hint: 'چیزی که یاد می‌گیریم', grade: 3, distractors: ['ذ', 'ص'] },
  { id: 'baran', word: 'باران', hint: 'از ابر می‌بارد', grade: 3, distractors: ['پ', 'م'] },
  { id: 'sandali', word: 'صندلی', hint: 'روی آن می‌نشینیم', grade: 3, distractors: ['س', 'ذ'] },
  { id: 'setare', word: 'ستاره', hint: 'شب‌ها در آسمان چشمک می‌زند', grade: 3, distractors: ['ص', 'ح'] },
  { id: 'panjere', word: 'پنجره', hint: 'از آن بیرون را می‌بینیم', grade: 3, distractors: ['ب', 'ح'] },

  // ---------------- پایه چهارم ----------------
  { id: 'salamat', word: 'سلامت', hint: 'سالم و تندرست بودن', grade: 4, distractors: ['ص', 'ن'] },
  { id: 'kuhestan', word: 'کوهستان', hint: 'جای کوه‌های بلند', grade: 4, distractors: ['ق', 'ص'] },
  { id: 'daryanavard', word: 'دریانورد', hint: 'با کشتی دریا را می‌پیماید', grade: 4, distractors: ['ذ', 'ز'] },
  { id: 'neveshtan', word: 'نوشتن', hint: 'کار ما با مداد', grade: 4, distractors: ['ص', 'پ'] },
  { id: 'aseman', word: 'آسمان', hint: 'بالای سر ما', grade: 4, distractors: ['ص', 'ح'] },
  { id: 'golestan', word: 'گلستان', hint: 'جای پر از گل', grade: 4, distractors: ['ک', 'ص'] },
  { id: 'talash', word: 'تلاش', hint: 'کوشیدن برای کاری', grade: 4, distractors: ['ط', 'ص'] },
  { id: 'baradar', word: 'برادر', hint: 'پسرِ هم‌خانواده‌ی ما', grade: 4, distractors: ['پ', 'ذ'] },

  // ---------------- پایه پنجم ----------------
  { id: 'eftekhar', word: 'افتخار', hint: 'احساس سر بلندی', grade: 5, distractors: ['ق', 'غ'] },
  { id: 'mehrabani', word: 'مهربانی', hint: 'خوبی کردن با دیگران', grade: 5, distractors: ['ح', 'ئ'] },
  { id: 'sedaghat', word: 'صداقت', hint: 'راست‌گو بودن', grade: 5, distractors: ['س', 'غ'] },
  { id: 'dalavar', word: 'دلاور', hint: 'شجاع و بی‌باک', grade: 5, distractors: ['ذ', 'ز'] },
  { id: 'aramesh', word: 'آرامش', hint: 'خیال راحت و بی‌نگرانی', grade: 5, distractors: ['ص', 'ن'] },
  { id: 'gonjeshk', word: 'گنجشک', hint: 'پرنده‌ی کوچک آشنا', grade: 5, distractors: ['ق', 'ص'] },
  { id: 'tandorosti', word: 'تندرستی', hint: 'سلامتی بدن', grade: 5, distractors: ['ص', 'ئ'] },
  { id: 'porsesh', word: 'پرسش', hint: 'سؤال کردن از چیزی', grade: 5, distractors: ['ب', 'ص'] },

  // ---------------- پایه ششم ----------------
  { id: 'esteghamat', word: 'استقامت', hint: 'سخت کوشی و پایداری', grade: 6, distractors: ['ص', 'غ'] },
  { id: 'hooshmand', word: 'هوشمند', hint: 'باهوش و زیرک', grade: 6, distractors: ['ح', 'ص'] },
  { id: 'omidvar', word: 'امیدوار', hint: 'انتظار خوبی داشتن', grade: 6, distractors: ['ئ', 'ذ'] },
  { id: 'daneshmand', word: 'دانشمند', hint: 'کسی که خیلی می‌داند', grade: 6, distractors: ['ذ', 'ص'] },
  { id: 'karname', word: 'کارنامه', hint: 'برگه‌ی نمره‌های مدرسه', grade: 6, distractors: ['ق', 'ح'] },
  { id: 'sarmashgh', word: 'سرمشق', hint: 'تمرینی که سر کلاس می‌نویسیم', grade: 6, distractors: ['ص', 'غ'] },
  { id: 'masoul', word: 'مسئول', hint: 'کسی که کاری به او سپرده شده', grade: 6, distractors: ['ی', 'ص'] },
  { id: 'maghale', word: 'مقاله', hint: 'نوشته‌ای برای روزنامه یا مجله', grade: 6, distractors: ['غ', 'ح'] },
];

export const GRADE_LABELS: Record<Grade, string> = {
  1: 'اول ابتدایی',
  2: 'دوم ابتدایی',
  3: 'سوم ابتدایی',
  4: 'چهارم ابتدایی',
  5: 'پنجم ابتدایی',
  6: 'ششم ابتدایی',
};

export function dictationWordsForGrade(grade: Grade): DictationWord[] {
  return DICTATION_WORDS.filter((w) => w.grade === grade);
}

export function dictationAudioId(word: DictationWord): string {
  return `dict-${word.id}`;
}
