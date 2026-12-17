import { Link } from 'react-router-dom';
import { TRACE_LETTERS } from '../../content/handwriting';
import { Card } from '../../components/ui/Card';
import { toPersianDigits } from '../../utils/persian';

export function HandwritingPage() {
  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">خط‌نویسی</h1>
      <p className="mt-1 text-slate-500">
        روی حرف بکش و بنویس — با انگشت یا ماوس. فعلاً {toPersianDigits(TRACE_LETTERS.length)} حرف آماده است.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {TRACE_LETTERS.map((letter) => (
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
          مسیر نقطه‌چین، نقطه شروع سبز و فلش جهت را دنبال کن. بعد از هر نوشتن «بررسی» را بزن.
        </p>
      </Card>
    </div>
  );
}
