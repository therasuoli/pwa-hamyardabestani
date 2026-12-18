export interface ReadingWord {
  word: string;
  hint: string;
}

/**
 * Number of bundled audio files for reading words (read-0.mp3 … read-15.mp3).
 * The first 16 entries of READING_WORDS must keep their order so the audio
 * indices stay aligned. Words after this index are read silently (no sound).
 */
export const READING_AUDIO_COUNT = 16;

/**
 * Grade-1 friendly Persian words for the "find the missing letter" exercise.
 * All words are original content, checked orthography.
 * v0.5.0: expanded from 16 to 40 practice words (audio-safe append).
 */
export const READING_WORDS: ReadingWord[] = [
  // ——— first 16: indexed audio (read-0 … read-15), order must not change ———
  { word: 'مادر', hint: 'کسی که به ما خیلی محبت می‌کند' },
  { word: 'آب', hint: 'نوشیدنی شفاف و حیاتی' },
  { word: 'نان', hint: 'غذایی که از نانوایی می‌گیریم' },
  { word: 'ماه', hint: 'در آسمان شب می‌درخشد' },
  { word: 'کتاب', hint: 'در آن داستان و عکس دارد و می‌خوانیم' },
  { word: 'گل', hint: 'بو دارد و در باغ می‌روید' },
  { word: 'دریا', hint: 'آب بزرگ و موج دارد' },
  { word: 'پرنده', hint: 'بال دارد و پرواز می‌کند' },
  { word: 'ماهی', hint: 'در آب زندگی می‌کند' },
  { word: 'سیب', hint: 'میوه‌ای سرخ یا سبز' },
  { word: 'توپ', hint: 'گرد است و با آن بازی می‌کنیم' },
  { word: 'درخت', hint: 'بلند است و برگ دارد' },
  { word: 'شهر', hint: 'جایی که خیابان و خانه‌ها دارد' },
  { word: 'معلم', hint: 'در مدرسه به ما درس می‌دهد' },
  { word: 'مداد', hint: 'با آن می‌نویسیم' },
  { word: 'زهره', hint: 'سیاره‌ی درخشان آسمان شب' },
  // ——— appended in v0.5.0: read-16 … (no bundled audio yet) ———
  { word: 'اسب', hint: 'حیوانی که سوار بر آن می‌دویم' },
  { word: 'انار', hint: 'میوه‌ای با دانه‌های سرخ' },
  { word: 'لیمو', hint: 'میوه‌ای زرد و ترش' },
  { word: 'مرغ', hint: 'پرنده‌ای که تخم می‌گذارد' },
  { word: 'کلید', hint: 'با آن در را باز می‌کنیم' },
  { word: 'ستاره', hint: 'شب‌ها در آسمان چشمک می‌زند' },
  { word: 'دفتر', hint: 'در آن درس می‌نویسیم' },
  { word: 'تخته', hint: 'سرِ کلاس با گچ رویش می‌نویسند' },
  { word: 'کلاس', hint: 'اتاقی که در آن درس می‌خوانیم' },
  { word: 'مدرسه', hint: 'جای درس خواندن و دوستی' },
  { word: 'باران', hint: 'از ابر می‌بارد' },
  { word: 'برف', hint: 'زمستان می‌بارد و سفید است' },
  { word: 'باد', hint: 'درخت‌ها را تکان می‌دهد' },
  { word: 'آسمان', hint: 'بالای سر ما است' },
  { word: 'خورشید', hint: 'روزها نور و گرما می‌دهد' },
  { word: 'کوه', hint: 'بلند و سنگی است' },
  { word: 'جنگل', hint: 'جای درخت‌های بسیار' },
  { word: 'جاده', hint: 'ماشین‌ها روی آن می‌روند' },
  { word: 'دوچرخه', hint: 'با پدال می‌رانیم' },
  { word: 'لباس', hint: 'آن را می‌پوشیم' },
  { word: 'کفش', hint: 'آن را به پا می‌کنیم' },
  { word: 'ساعت', hint: 'زمان را نشان می‌دهد' },
  { word: 'پنجره', hint: 'از آن بیرون را می‌بینیم' },
  { word: 'صندلی', hint: 'روی آن می‌نشینیم' },
];
