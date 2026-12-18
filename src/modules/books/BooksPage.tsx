import { useState } from 'react';
import { Link } from 'react-router-dom';
import { booksForGrade, BOOK_SOURCE_NAME, BOOK_SOURCE_URL, SCHOOL_BOOKS, SUBJECT_META } from '../../content/books';
import { ALL_GRADES, GRADE_NAMES } from '../../content/curriculum';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { ModuleGlyph, MODULE_TILE_GRADIENTS } from '../../components/ui/TabIcon';
import { Card } from '../../components/ui/Card';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap } from '../../services/audio';

/**
 * «کتاب‌های درسی» — every official elementary textbook (پایه اول تا ششم),
 * streamed straight from the ministry server (chap.oerp.ir). The child
 * picks a grade; the books of that grade appear grouped by subject, each
 * opening the in-app reader. No PDF is bundled — the reader opens the
 * official file, so the content is always the current school year.
 */
export function BooksPage() {
  const { student } = useActiveStudent();
  const [grade, setGrade] = useState<number>(student?.grade ?? 1);
  const books = booksForGrade(grade);

  return (
    <div>
      <header className="mt-1 mb-3 flex items-center gap-3">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-toy ${MODULE_TILE_GRADIENTS.books}`}>
          <ModuleGlyph name="books" className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-xl font-black text-slate-800">کتاب‌های درسی</h1>
          <p className="text-xs text-slate-500">همه‌ی کتاب‌های رسمی از پایه اول تا ششم</p>
        </div>
      </header>

      {/* Grade selector — «انتخاب کلاس: اول تا ششم» */}
      <div className="grid grid-cols-6 gap-1.5" role="group" aria-label="انتخاب پایه">
        {ALL_GRADES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              sfxTap();
              setGrade(g);
            }}
            aria-pressed={grade === g}
            className={`rounded-2xl px-1 py-2.5 text-sm font-black transition ${
              grade === g
                ? 'bg-gradient-to-br from-violet-600 via-primary to-indigo-500 text-white shadow-toy'
                : 'bg-white text-slate-500 shadow-card hover:text-primary'
            }`}
          >
            {toPersianDigits(g)}
            <span className="mt-0.5 block text-[10px] font-bold opacity-80">{GRADE_NAMES[g]}</span>
          </button>
        ))}
      </div>

      <p className="mt-4 text-xs font-bold text-slate-500">
        کتاب‌های پایه {GRADE_NAMES[grade as 1]} ({toPersianDigits(books.length)} کتاب):
      </p>

      <div className="mt-2 space-y-2.5">
        {books.map((b) => {
          const meta = SUBJECT_META[b.subject];
          return (
            <Card key={b.code} className="flex items-center gap-3 border-0 shadow-card">
              <span
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                  MODULE_TILE_GRADIENTS[meta.icon as keyof typeof MODULE_TILE_GRADIENTS] ??
                  'bg-gradient-to-br from-blue-500 to-indigo-500'
                }`}
              >
                <ModuleGlyph name={meta.icon as 'books'} className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-black text-slate-800">{b.title}</p>
                <span className={`mt-0.5 inline-block rounded-lg px-2 py-0.5 text-[10px] font-black ${meta.chip}`}>
                  {meta.name}
                </span>
              </div>
              <Link
                to={`/books/${b.code}`}
                onClick={() => sfxTap()}
                className="shrink-0 rounded-xl bg-primary px-3 py-2 text-xs font-black text-white shadow-sm transition active:scale-95"
              >
                خواندن کتاب
              </Link>
            </Card>
          );
        })}
      </div>

      <p className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-center text-[11px] leading-5 text-slate-500">
        منبع رسمی: {BOOK_SOURCE_NAME} —{' '}
        <a href={BOOK_SOURCE_URL} target="_blank" rel="noreferrer" className="font-black text-primary underline">
          chap.oerp.ir/school-books
        </a>
        <br />
        کتاب‌ها از سرور رسمی وزارت آموزش‌وپرورش بارگذاری می‌شوند؛ برای مشاهده اینترنت لازم است.
      </p>
      <p className="mt-1 text-center text-[11px] text-slate-400">
        سال تحصیلی ۱۴۰۵–۱۴۰۶ · {toPersianDigits(SCHOOL_BOOKS.length)} کتاب در این اپلیکیشن
      </p>
    </div>
  );
}
