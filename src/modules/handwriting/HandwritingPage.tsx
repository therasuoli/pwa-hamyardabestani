import { useState } from 'react';
import { Link } from 'react-router-dom';
import { TRACE_DIGITS, TRACE_LETTERS } from '../../content/handwriting';
import { Card } from '../../components/ui/Card';
import { toPersianDigits } from '../../utils/persian';
import { sfxTap } from '../../services/audio';

type Studio = 'letters' | 'digits';

export function HandwritingPage() {
  const [studio, setStudio] = useState<Studio>('letters');
  const entries = studio === 'letters' ? TRACE_LETTERS : TRACE_DIGITS;

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">خط‌نویسی</h1>
      <p className="mt-1 text-slate-500">
        داخل شکل حرف را با انگشت یا ماوس بنویس — مثل کتابِ کار. {toPersianDigits(TRACE_LETTERS.length)} حرف و{' '}
        {toPersianDigits(TRACE_DIGITS.length)} عدد آماده است.
      </p>

      {/* Studio switch */}
      <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => {
            if (studio !== 'letters') sfxTap();
            setStudio('letters');
          }}
          aria-pressed={studio === 'letters'}
          className={`rounded-xl px-4 py-2 text-sm font-black transition ${
            studio === 'letters' ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
          }`}
        >
          ✍️ حروف الفبا
        </button>
        <button
          type="button"
          onClick={() => {
            if (studio !== 'digits') sfxTap();
            setStudio('digits');
          }}
          aria-pressed={studio === 'digits'}
          className={`rounded-xl px-4 py-2 text-sm font-black transition ${
            studio === 'digits' ? 'bg-white text-primary shadow-sm' : 'text-slate-500'
          }`}
        >
          🔢 اعداد
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {entries.map((letter) => (
          <Link
            key={letter.id}
            to={`/handwriting/${letter.id}`}
            className="flex flex-col items-center rounded-2xl border border-slate-100 bg-white py-4 shadow-sm transition hover:border-primary-light"
          >
            <span className="text-4xl font-black text-primary">{letter.char}</span>
            <span className="mt-1 text-xs font-bold text-slate-500">{letter.name}</span>
          </Link>
        ))}
      </div>

      <Card className="mt-5 bg-primary-soft">
        <p className="text-sm font-bold text-primary">
          مسیر خاکستری دقیقاً شکل خودِ حرف است — از نقطه سبز شروع کن و داخل مسیر بنویس. دایره‌های زرد را هم بزن.
          بعد از هر نوشتن «بررسی» را بزن تا دقتت را ببینی.
        </p>
      </Card>
    </div>
  );
}
