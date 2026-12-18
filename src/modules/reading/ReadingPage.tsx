import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { Link } from 'react-router-dom';
import { useEffect } from 'react';
import { READING_AUDIO_COUNT, READING_WORDS } from '../../content/reading-words';
import { toPersianDigits } from '../../utils/persian';
import { playSequence, sfxTap } from '../../services/audio';
import { cancelPersianSpeech, speakPersian } from '../../services/speech';

const TILE_COLORS = [
  'bg-amber-50 text-amber-700 border-amber-100',
  'bg-sky-50 text-sky-700 border-sky-100',
  'bg-rose-50 text-rose-700 border-rose-100',
  'bg-emerald-50 text-emerald-700 border-emerald-100',
];

export function ReadingPage() {
  // Leaving the page must not leave the AI voice talking in the background.
  useEffect(() => () => cancelPersianSpeech(), []);

  function listen(entry: { word: string }, index: number): void {
    sfxTap();
    if (index < READING_AUDIO_COUNT) {
      void playSequence([`read-${index}`]); // bundled offline voice
    } else {
      void speakPersian(entry.word); // AI voice (online), no bundled file
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">خواندن</h1>
      <p className="mt-1 text-slate-500">
        حرف گم‌شده کلمه‌ها را پیدا کن و کلمه‌ها را کامل بخوان — {toPersianDigits(READING_WORDS.length)} کلمه در این
        تمرین است.
      </p>

      <Card className="mt-4">
        <p className="font-black text-slate-800">تمرین «حرف گم‌شده»</p>
        <p className="mt-1 text-sm text-slate-500">
          یک حرف از کلمه حذف شده است؛ از بین گزینه‌ها حرف درست را انتخاب کن. اگر کمک خواستی، معنی کلمه را نشان می‌دهیم.
        </p>
        <Link to="/reading/quiz" className="mt-3 inline-block">
          <Button>شروع تمرین</Button>
        </Link>
      </Card>

      <p className="mt-5 font-black text-slate-700">کلمه‌های تمرین — بشنو و بخوان</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {READING_WORDS.map((entry, i) => (
          <button
            key={entry.word}
            type="button"
            onClick={() => listen(entry, i)}
            aria-label={`شنیدن و خواندن کلمه ${entry.word}`}
            className={`flex min-h-16 items-center justify-between rounded-2xl border px-3 py-2 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${
              TILE_COLORS[i % TILE_COLORS.length]
            }`}
          >
            <span className="text-2xl font-black">{entry.word}</span>
            {i < READING_AUDIO_COUNT ? (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-600">
                <SpeakerIcon className="h-4 w-4" />
              </span>
            ) : (
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/60 text-slate-500">
                <SpeakerIcon className="h-4 w-4" />
                <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-primary text-[7px] font-black text-white">
                  Ai
                </span>
              </span>
            )}
          </button>
        ))}
      </div>
      {READING_WORDS.length > READING_AUDIO_COUNT && (
        <p className="mt-2 text-[11px] leading-5 text-slate-400">
          کلمه‌های {toPersianDigits(READING_AUDIO_COUNT + 1)} به بعد با نشان «Ai» با صدای هوش مصنوعی خوانده می‌شوند و
          به اینترنت نیاز دارند؛ بقیه بدون اینترنت هم صدا دارند .
        </p>
      )}
    </div>
  );
}
