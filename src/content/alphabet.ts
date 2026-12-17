export interface PersianLetter {
  id: string;
  char: string;
  /** تلفظ نام حرف، مثل «بِ» */
  name: string;
  nameLatin: string;
  /** آیا این حرف در کلمه به حرف بعدی می‌چسبد؟ */
  connects: boolean;
  exampleWord: string;
  exampleCategory: string;
  order: number;
}

/** حروف نچسب (به حرف بعد نمی‌چسبند) */
export const NON_CONNECTING_CHARS = ['ا', 'د', 'ذ', 'ر', 'ز', 'ژ', 'و'] as const;

type RawLetter = Omit<PersianLetter, 'connects' | 'order'>;

const RAW_LETTERS: RawLetter[] = [
  { id: 'alef', char: 'ا', name: 'اَلِف', nameLatin: 'alef', exampleWord: 'آب', exampleCategory: 'نوشیدنی' },
  { id: 'be', char: 'ب', name: 'بِ', nameLatin: 'be', exampleWord: 'باران', exampleCategory: 'طبیعت' },
  { id: 'pe', char: 'پ', name: 'پِ', nameLatin: 'pe', exampleWord: 'پرنده', exampleCategory: 'حیوان' },
  { id: 'te', char: 'ت', name: 'تِ', nameLatin: 'te', exampleWord: 'تابستان', exampleCategory: 'فصل' },
  { id: 'se', char: 'ث', name: 'ثِ', nameLatin: 'se', exampleWord: 'ثمر', exampleCategory: 'طبیعت' },
  { id: 'jim', char: 'ج', name: 'جیم', nameLatin: 'jim', exampleWord: 'جوجه', exampleCategory: 'حیوان' },
  { id: 'che', char: 'چ', name: 'چِ', nameLatin: 'che', exampleWord: 'چراغ', exampleCategory: 'وسیله' },
  { id: 'he-hutti', char: 'ح', name: 'حِ', nameLatin: 'he', exampleWord: 'حیوان', exampleCategory: 'حیوان' },
  { id: 'khe', char: 'خ', name: 'خِ', nameLatin: 'khe', exampleWord: 'خورشید', exampleCategory: 'طبیعت' },
  { id: 'dal', char: 'د', name: 'دال', nameLatin: 'dal', exampleWord: 'دریا', exampleCategory: 'طبیعت' },
  { id: 'zal', char: 'ذ', name: 'ذال', nameLatin: 'zal', exampleWord: 'ذرت', exampleCategory: 'غذا' },
  { id: 're', char: 'ر', name: 'رِ', nameLatin: 're', exampleWord: 'رنگین‌کمان', exampleCategory: 'طبیعت' },
  { id: 'ze', char: 'ز', name: 'زِ', nameLatin: 'ze', exampleWord: 'زرافه', exampleCategory: 'حیوان' },
  { id: 'zhe', char: 'ژ', name: 'ژِ', nameLatin: 'zhe', exampleWord: 'ژاله', exampleCategory: 'طبیعت' },
  { id: 'sin', char: 'س', name: 'سین', nameLatin: 'sin', exampleWord: 'ستاره', exampleCategory: 'طبیعت' },
  { id: 'shin', char: 'ش', name: 'شین', nameLatin: 'shin', exampleWord: 'شکلات', exampleCategory: 'غذا' },
  { id: 'sad', char: 'ص', name: 'صاد', nameLatin: 'sad', exampleWord: 'صابون', exampleCategory: 'وسیله' },
  { id: 'zad', char: 'ض', name: 'ضاد', nameLatin: 'zad', exampleWord: 'ضربان', exampleCategory: 'بدن' },
  { id: 'ta', char: 'ط', name: 'طِ', nameLatin: 'ta', exampleWord: 'طوطی', exampleCategory: 'حیوان' },
  { id: 'za', char: 'ظ', name: 'ظِ', nameLatin: 'za', exampleWord: 'ظرف', exampleCategory: 'وسیله' },
  { id: 'ein', char: 'ع', name: 'عین', nameLatin: 'ein', exampleWord: 'عروسک', exampleCategory: 'اسباب‌بازی' },
  { id: 'ghein', char: 'غ', name: 'غین', nameLatin: 'ghein', exampleWord: 'غزال', exampleCategory: 'حیوان' },
  { id: 'fe', char: 'ف', name: 'فِ', nameLatin: 'fe', exampleWord: 'فیل', exampleCategory: 'حیوان' },
  { id: 'ghaf', char: 'ق', name: 'قاف', nameLatin: 'ghaf', exampleWord: 'قناری', exampleCategory: 'حیوان' },
  { id: 'kaf', char: 'ک', name: 'کاف', nameLatin: 'kaf', exampleWord: 'کتاب', exampleCategory: 'وسیله' },
  { id: 'gaf', char: 'گ', name: 'گاف', nameLatin: 'gaf', exampleWord: 'گل', exampleCategory: 'طبیعت' },
  { id: 'lam', char: 'ل', name: 'لام', nameLatin: 'lam', exampleWord: 'لیمو', exampleCategory: 'غذا' },
  { id: 'mim', char: 'م', name: 'میم', nameLatin: 'mim', exampleWord: 'ماه', exampleCategory: 'طبیعت' },
  { id: 'nun', char: 'ن', name: 'نون', nameLatin: 'nun', exampleWord: 'نان', exampleCategory: 'غذا' },
  { id: 'vav', char: 'و', name: 'واو', nameLatin: 'vav', exampleWord: 'ویترین', exampleCategory: 'وسیله' },
  { id: 'he-do-cheshm', char: 'ه', name: 'هِ', nameLatin: 'he', exampleWord: 'هوا', exampleCategory: 'طبیعت' },
  { id: 'ye', char: 'ی', name: 'یِ', nameLatin: 'ye', exampleWord: 'یخ', exampleCategory: 'طبیعت' },
];

export const PERSIAN_ALPHABET: PersianLetter[] = RAW_LETTERS.map((l, i) => ({
  ...l,
  order: i + 1,
  connects: !(NON_CONNECTING_CHARS as readonly string[]).includes(l.char),
}));

export function findLetter(id: string): PersianLetter | undefined {
  return PERSIAN_ALPHABET.find((l) => l.id === id);
}

const ZWJ = '\u200d';

/**
 * The four positional forms of a letter, produced with Zero-Width Joiner
 * (the standard, reliable way to render positional forms with any OpenType
 * Persian font). For non-connecting letters only isolated/final are real
 * forms — callers must handle that with the `connects` flag.
 */
export function letterForms(char: string): {
  isolated: string;
  initial: string;
  medial: string;
  final: string;
} {
  return {
    isolated: char,
    initial: char + ZWJ,
    medial: ZWJ + char + ZWJ,
    final: ZWJ + char,
  };
}

export const MODULE_LABELS: Record<string, string> = {
  alphabet: 'الفبای فارسی',
  handwriting: 'خوشنویسی',
  math: 'ریاضی',
  reading: 'خواندن',
  games: 'بازی‌ها',
  colors: 'رنگ‌ها و شکل‌ها',
  dictation: 'املا',
};
