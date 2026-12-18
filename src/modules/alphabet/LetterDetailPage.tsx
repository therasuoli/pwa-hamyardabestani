import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { findLetter, letterForms } from '../../content/alphabet';
import { findTraceLetter } from '../../content/handwriting';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { cancelPersianSpeech, speakExampleWord, speakIds, speakLetter } from '../../services/speech';
import { sfxTap } from '../../services/audio';

const FORM_LABELS = [
  { key: 'isolated', label: 'جدا' },
  { key: 'initial', label: 'اولِ کلمه' },
  { key: 'medial', label: 'وسط کلمه' },
  { key: 'final', label: 'آخرِ کلمه' },
] as const;

export function LetterDetailPage() {
  const { id } = useParams();
  const letter = id ? findLetter(id) : undefined;

  // Greet the letter with its name and example word, spoken aloud (AI voice).
  useEffect(() => {
    if (letter) void speakIds([`letter-${letter.id}`, `word-${letter.id}`]);
    return () => cancelPersianSpeech();
  }, [letter?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!letter) {
    return <Card className="mt-6 text-center text-slate-600">این حرف پیدا نشد.</Card>;
  }

  const forms = letterForms(letter.char);
  const trace = findTraceLetter(letter.id);

  return (
    <div>
      <Card className="relative text-center">
        <button
          type="button"
          onClick={() => {
            sfxTap();
            void speakLetter(letter.id);
          }}
          aria-label={`شنیدن نام حرف ${letter.name}`}
          className="absolute left-3 top-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary shadow-sm transition hover:bg-indigo-100 active:scale-90"
        >
          <SpeakerIcon className="h-7 w-7" />
        </button>
        <p className="text-7xl font-black text-primary animate-float" aria-label={`حرف ${letter.name}`}>
          {letter.char}
        </p>
        <p className="mt-2 text-xl font-black text-slate-800">{letter.name}</p>
      </Card>

      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <p className="font-black text-slate-800">کلمه‌ی نمونه</p>
          <button
            type="button"
            onClick={() => {
              sfxTap();
              void speakExampleWord(letter.id);
            }}
            aria-label={`شنیدن کلمه ${letter.exampleWord}`}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent transition hover:bg-amber-100 active:scale-90"
          >
            <SpeakerIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="mt-2 rounded-2xl bg-accent-soft py-5 text-center">
          <p className="text-4xl font-black text-accent">{letter.exampleWord}</p>
          <p className="mt-1 text-sm font-bold text-amber-600">{letter.exampleCategory}</p>
        </div>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">شکل‌های حرف در کلمه</p>
        {letter.connects ? (
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {FORM_LABELS.map((f) => (
              <div key={f.key} className="rounded-xl bg-slate-50 py-3">
                <p className="text-3xl font-black text-slate-800">{forms[f.key]}</p>
                <p className="mt-1 text-xs font-bold text-slate-400">{f.label}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm font-bold text-slate-500">
            این حرف «نچسب» است؛ فقط به حرف قبلی می‌چسبد و شکل جدا و آخرِ کلمه دارد.
          </p>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Link to="/alphabet/quiz">
          <Button className="w-full">آزمون الفبا</Button>
        </Link>
        {trace ? (
          <Link to={`/handwriting/${letter.id}`}>
            <Button variant="secondary" className="w-full">
              تمرین خط
            </Button>
          </Link>
        ) : (
          <Link to="/handwriting">
            <Button variant="ghost" className="w-full">
              حرف‌های دیگر
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
