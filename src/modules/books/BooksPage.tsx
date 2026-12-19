import { useState } from 'react';
import { Link } from 'react-router-dom';
import { booksForGrade, BOOK_SOURCE_NAME, BOOK_SOURCE_URL, SCHOOL_BOOKS, SUBJECT_META } from '../../content/books';
import {
  ALL_GRADES,
  GRADE_NAMES,
  PRACTICE_LABELS,
  PRACTICE_ROUTES,
  subjectsForGrade,
} from '../../content/curriculum';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { ModuleGlyph, MODULE_TILE_GRADIENTS, AiBadge } from '../../components/ui/TabIcon';
import { Card } from '../../components/ui/Card';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap } from '../../services/audio';
import type { Grade } from '../../types';

/**
 * The quiz sections whose «تمرین تازه» launcher accepts a subject context
 * (router state) — questions are then generated from the child's official
 * textbook, like a teacher assigning from the class book.
 */
const AI_QUIZ_TARGETS = new Set(['alphabet', 'math', 'reading', 'colors']);

/**
 * «کتاب‌های درسی» — the ONE textbook section of the app (the former
 * duplicate «دروس» page was merged in here). The child picks a grade
 * (اول تا ششم) and sees every subject of that grade as one card:
 * the official ministry book (opens the in-app reader, served from THIS
 * repository), the curriculum topics, and the practice drills whose
 * «تمرین تازه» questions are grounded in that very book — the app behaves
 * like a teacher: «از کتابِ همین پایه».
 */
export function BooksPage() {
  const { student } = useActiveStudent();
  const [grade, setGrade] = useState<Grade>(student?.grade ?? 1);
  const subjects = subjectsForGrade(grade);
  const books = booksForGrade(grade);
  const covered = new Set(subjects.map((s) => s.id));
  const extraBooks = books.filter((b) => !covered.has(b.subject));

  return (
    <div>
      <header className="mt-1 mb-3 flex items-center gap-3">
        <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-toy ${MODULE_TILE_GRADIENTS.books}`}>
          <ModuleGlyph name="books" className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-xl font-black text-slate-800">کتاب‌های درسی</h1>
          <p className="text-xs text-slate-500">
            دروس پایه {GRADE_NAMES[grade]} — موضوع‌ها، تمرین و کتاب رسمی وزارت آموزش‌وپرورش
          </p>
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
        درس‌های پایه {GRADE_NAMES[grade]} ({toPersianDigits(subjects.length)} درس از{' '}
        {toPersianDigits(books.length)} کتاب رسمی):
      </p>

      <div className="mt-2 space-y-3">
        {subjects.map((s) => {
          const grounded = AI_QUIZ_TARGETS.has(s.practice[0] ?? '') && s.book !== null;
          return (
            <Card key={s.id} className="border-0 shadow-card">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                    MODULE_TILE_GRADIENTS[s.meta.icon as keyof typeof MODULE_TILE_GRADIENTS] ??
                    'bg-gradient-to-br from-blue-500 to-indigo-500'
                  }`}
                >
                  <ModuleGlyph name={s.meta.icon as 'books'} className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-black text-slate-800">{s.meta.name}</p>
                  {s.book ? (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">کتاب رسمی: {s.book.title}</p>
                  ) : (
                    <p className="mt-0.5 text-[11px] text-slate-500">بدون کتاب جداگانه در این پایه</p>
                  )}
                </div>
                {s.book && (
                  <Link
                    to={`/books/${s.book.code}`}
                    onClick={() => sfxTap()}
                    className="shrink-0 rounded-xl bg-white px-3 py-2 text-[11px] font-black text-primary shadow-card transition active:scale-95"
                  >
                    خواندن کتاب
                  </Link>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {s.topics.map((t) => (
                  <span key={t} className={`rounded-lg px-2 py-1 text-[10px] font-bold ${s.meta.chip}`}>
                    {t}
                  </span>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {s.practice.map((target) => {
                  const withBook = AI_QUIZ_TARGETS.has(target) && s.book !== null;
                  return (
                    <Link
                      key={target}
                      to={PRACTICE_ROUTES[target]}
                      state={
                        withBook && s.book
                          ? { aiSubject: { subjectName: s.meta.name, bookTitle: s.book.title, topics: s.topics } }
                          : undefined
                      }
                      onClick={() => sfxTap()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-black text-white shadow-sm transition active:scale-95"
                    >
                      {withBook && <AiBadge className="h-4 w-4" textClass="text-[8px]" />}
                      {PRACTICE_LABELS[target]}
                    </Link>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Official books that have no separate درس card in this grade — every
          ministry book stays reachable from this ONE section. */}
      {extraBooks.length > 0 && (
        <>
          <p className="mt-4 text-xs font-bold text-slate-500">سایر کتاب‌های رسمی این پایه:</p>
          <div className="mt-2 space-y-2">
            {extraBooks.map((b) => {
              const meta = SUBJECT_META[b.subject];
              return (
                <Card key={b.code} className="flex items-center gap-3 border-0 shadow-card">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
                      MODULE_TILE_GRADIENTS[meta.icon as keyof typeof MODULE_TILE_GRADIENTS] ??
                      'bg-gradient-to-br from-blue-500 to-indigo-500'
                    }`}
                  >
                    <ModuleGlyph name={meta.icon as 'books'} className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-black text-slate-800">{b.title}</p>
                    <span className={`mt-0.5 inline-block rounded-lg px-2 py-0.5 text-[10px] font-black ${meta.chip}`}>
                      {meta.name}
                    </span>
                  </div>
                  <Link
                    to={`/books/${b.code}`}
                    onClick={() => sfxTap()}
                    className="shrink-0 rounded-xl bg-white px-3 py-2 text-[11px] font-black text-primary shadow-card transition active:scale-95"
                  >
                    خواندن کتاب
                  </Link>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-center text-[11px] leading-5 text-slate-500">
        موضوع‌ها بر اساس برنامه‌ی درسی رسمی پایه {GRADE_NAMES[grade]} است و سؤال‌های هوشمند از کتاب‌های همان
        پایه ساخته می‌شوند — مثل تمرینی که معلم از کتاب کلاس می‌دهد.
        <br />
        کتاب‌ها داخل خود اپلیکیشن ذخیره شده‌اند؛ بار اول با اینترنت باز می‌شوند و بعد از آن آفلاین هم خوانده
        می‌شوند. منبع رسمی: {BOOK_SOURCE_NAME} —{' '}
        <a href={BOOK_SOURCE_URL} target="_blank" rel="noreferrer" className="font-black text-primary underline">
          chap.oerp.ir/school-books
        </a>
      </p>
      <p className="mt-1 text-center text-[11px] text-slate-400">
        سال تحصیلی ۱۴۰۵–۱۴۰۶ · {toPersianDigits(SCHOOL_BOOKS.length)} کتاب رسمی در این اپلیکیشن
      </p>
    </div>
  );
}
