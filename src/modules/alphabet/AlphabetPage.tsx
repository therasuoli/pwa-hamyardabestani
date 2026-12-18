import { Link } from 'react-router-dom';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { speakLetter } from '../../services/speech';
import { sfxTap } from '../../services/audio';
import { toPersianDigits } from '../../utils/persian';

/** Rotating pastel palette so the letter grid looks playful, not uniform. */
const TILE_COLORS = [
  'bg-indigo-50 text-primary border-indigo-100',
  'bg-rose-50 text-rose-600 border-rose-100',
  'bg-amber-50 text-amber-600 border-amber-100',
  'bg-emerald-50 text-emerald-600 border-emerald-100',
  'bg-sky-50 text-sky-600 border-sky-100',
  'bg-violet-50 text-violet-600 border-violet-100',
];

export function AlphabetPage() {
  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">الفبای فارسی</h1>
      <p className="mt-1 text-slate-500">روی هر حرف بزن تا شکل‌ها و صدایش را ببینی و بشنوی.</p>

      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {PERSIAN_ALPHABET.map((letter, i) => (
          <div
            key={letter.id}
            className={`relative flex flex-col items-center rounded-2xl border py-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
              TILE_COLORS[i % TILE_COLORS.length]
            }`}
          >
            <Link to={`/alphabet/${letter.id}`} className="flex flex-col items-center" aria-label={`حرف ${letter.name}`}>
              <span className="text-4xl font-black">{letter.char}</span>
              <span className="mt-1 text-xs font-bold text-slate-500">{letter.name}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                sfxTap();
                void speakLetter(letter.id);
              }}
              aria-label={`شنیدن صدای حرف ${letter.name}`}
              className="absolute left-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-primary shadow-sm transition hover:bg-white active:scale-90"
            >
              <SpeakerIcon className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <Card className="mt-5 flex items-center justify-between">
        <div>
          <p className="font-black text-slate-800">آزمون الفبا</p>
          <p className="text-sm text-slate-500">{toPersianDigits(10)} سؤال با صدا از همه حرف‌ها</p>
        </div>
        <Link to="/alphabet/quiz">
          <Button>شروع آزمون</Button>
        </Link>
      </Card>
    </div>
  );
}
