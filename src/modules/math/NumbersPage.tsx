import { Link } from 'react-router-dom';
import { sfxTap } from '../../services/audio';
import { speakIds } from '../../services/speech';
import { numberAudioIds } from '../../utils/number-audio';
import { toPersianDigits } from '../../utils/persian';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

const SMALL = Array.from({ length: 21 }, (_, i) => i); // ۰..۲۰
const TENS = [30, 40, 50, 60, 70, 80, 90, 100];

const TILE_COLORS = [
  'bg-indigo-50 text-primary',
  'bg-rose-50 text-rose-600',
  'bg-amber-50 text-amber-600',
  'bg-emerald-50 text-emerald-600',
  'bg-sky-50 text-sky-600',
  'bg-violet-50 text-violet-600',
];

/** Tap-to-hear number explorer: speak any number, see dots for small ones. */
export function NumbersPage() {
  function speak(n: number) {
    sfxTap();
    void speakIds(numberAudioIds(n));
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">اعداد را بشناس</h1>
      <p className="mt-1 text-slate-500">روی هر عدد بزن تا صدایش را بشنوی.</p>

      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-5">
        {SMALL.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => speak(n)}
            aria-label={`عدد ${toPersianDigits(n)}`}
            className={`flex min-h-16 flex-col items-center justify-center rounded-2xl py-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${
              TILE_COLORS[n % TILE_COLORS.length]
            }`}
          >
            <span className="text-3xl font-black">{toPersianDigits(n)}</span>
            {n > 0 && (
              <span className="mt-1 flex max-w-[4.5rem] flex-wrap justify-center gap-0.5" aria-hidden="true">
                {Array.from({ length: n }, (_, i) => (
                  <span key={i} className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />
                ))}
              </span>
            )}
          </button>
        ))}
      </div>

      <p className="mt-5 font-black text-slate-700">عددهای ده‌تایی</p>
      <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {TENS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => speak(n)}
            aria-label={`عدد ${toPersianDigits(n)}`}
            className="min-h-14 rounded-2xl border border-slate-100 bg-white py-2 text-3xl font-black text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-primary-light active:scale-95"
          >
            {toPersianDigits(n)}
          </button>
        ))}
      </div>

      <p className="mt-5 font-black text-slate-700">هزار</p>
      <button
        type="button"
        onClick={() => speak(1000)}
        aria-label="عدد هزار"
        className="mt-2 min-h-14 w-full rounded-2xl border border-slate-100 bg-white py-2 text-3xl font-black text-slate-700 shadow-sm transition hover:-translate-y-0.5 active:scale-95"
      >
        {toPersianDigits(1000)}
      </button>

      <Card className="mt-5 flex items-center justify-between">
        <div>
          <p className="font-black text-slate-800">آزمون ریاضی</p>
          <p className="text-sm text-slate-500">با این اعداد جمع و تفریق تمرین کن</p>
        </div>
        <Link to="/math">
          <Button variant="secondary">شروع</Button>
        </Link>
      </Card>
    </div>
  );
}
