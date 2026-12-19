import { Link, useParams } from 'react-router-dom';
import { bookByCode, bookLocalPath, BOOK_SOURCE_NAME, SUBJECT_META } from '../../content/books';
import { ModuleGlyph, MODULE_TILE_GRADIENTS } from '../../components/ui/TabIcon';
import { Button } from '../../components/ui/Button';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap } from '../../services/audio';

/**
 * The in-app reader of an official textbook. Since v1.2.0 the PDF lives
 * INSIDE this repository (public/books/) and is served with the app, so
 * the reader shows the local copy — same origin, fast, and offline once
 * the service worker has cached it (CacheFirst). The official chap.oerp.ir
 * page stays one tap away as the ministry's source of truth.
 */
export function BookReaderPage() {
  const { code } = useParams<{ code: string }>();
  const book = code ? bookByCode(code) : null;

  if (!book) {
    return (
      <div className="py-14 text-center">
        <p className="text-5xl" aria-hidden="true">📕</p>
        <p className="mt-3 font-black text-slate-700">این کتاب پیدا نشد.</p>
        <Link to="/books" className="mt-4 inline-block">
          <Button>بازگشت به کتاب‌ها</Button>
        </Link>
      </div>
    );
  }

  const meta = SUBJECT_META[book.subject];
  const local = bookLocalPath(book);

  return (
    <div>
      <header className="mb-3 flex items-center gap-3">
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm ${
            MODULE_TILE_GRADIENTS[meta.icon as keyof typeof MODULE_TILE_GRADIENTS] ??
            'bg-gradient-to-br from-blue-500 to-indigo-500'
          }`}
        >
          <ModuleGlyph name={meta.icon as 'books'} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-black text-slate-800">{book.title}</h1>
          <p className="text-[11px] text-slate-500">
            {meta.name} · پایه {toPersianDigits(book.grade)} · کتاب رسمی وزارت آموزش‌وپرورش
          </p>
        </div>
      </header>

      <object
        data={local}
        type="application/pdf"
        className="h-[68vh] w-full rounded-3xl border border-slate-100 bg-slate-50 shadow-card"
        aria-label={`نمایش کتاب ${book.title}`}
      >
        <iframe
          src={local}
          title={`نمایش کتاب ${book.title}`}
          className="h-full w-full rounded-3xl"
        />
      </object>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <a
          href={local}
          target="_blank"
          rel="noreferrer"
          onClick={() => sfxTap()}
          className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 font-bold text-white shadow transition hover:bg-primary-dark active:scale-95"
        >
          دانلود کتاب (PDF)
        </a>
        <a
          href={book.pageUrl}
          target="_blank"
          rel="noreferrer"
          onClick={() => sfxTap()}
          className="inline-flex items-center justify-center rounded-xl bg-primary-soft px-4 py-2.5 font-bold text-primary shadow-sm transition hover:bg-indigo-100 active:scale-95"
        >
          صفحه‌ی رسمی کتاب
        </a>
      </div>

      <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-center text-[11px] leading-5 text-slate-500">
        این کتاب داخل خود اپلیکیشن ذخیره شده است؛ بار اول با اینترنت باز می‌شود و بعد از آن آفلاین هم خوانده
        می‌شود. نسخه‌ی رسمی و به‌روز: {BOOK_SOURCE_NAME} (chap.oerp.ir).
      </p>
    </div>
  );
}
