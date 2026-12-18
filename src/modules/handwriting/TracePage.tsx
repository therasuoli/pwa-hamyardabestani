import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  TRACE_DIGITS,
  TRACE_LETTERS,
  TRACE_PASS_COVERAGE,
  findTraceLetter,
  traceAudioId,
} from '../../content/handwriting';
import { recordAttempt } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { cancelPersianSpeech, speakId } from '../../services/speech';
import { sfxCorrect, sfxTap, sfxWrong } from '../../services/audio';
import { TraceCanvas } from './TraceCanvas';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { toPersianDigits } from '../../utils/persian';

export function TracePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const letter = id ? findTraceLetter(id) : undefined;
  const { student, loading } = useActiveStudent();

  const [coverage, setCoverage] = useState<number | null>(null);
  const [details, setDetails] = useState<{ dotsOk: boolean; inkEnough: boolean } | null>(null);
  const [passed, setPassed] = useState(false);
  const [tries, setTries] = useState(0);
  const [saved, setSaved] = useState(false);

  // Greet the child with the letter/digit name when the page opens.
  const letterId = letter?.id;
  const audioId = letter ? traceAudioId(letter) : undefined;
  useEffect(() => {
    if (audioId) void speakId(audioId);
    return () => cancelPersianSpeech();
  }, [audioId]);

  // Moving to another letter (via "حرف بعدی") must start a fresh attempt.
  useEffect(() => {
    setCoverage(null);
    setDetails(null);
    setPassed(false);
    setSaved(false);
    setTries(0);
  }, [letterId]);

  if (!letter) {
    return <Card className="mt-6 text-center text-slate-600">این حرف در مجموعه تمرین خط پیدا نشد.</Card>;
  }
  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  if (!student?.id) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای ذخیره پیشرفت اول پروفایل انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  // Next entry in the fixed practice order (letters, then digits; wraps around).
  const ordered = [...TRACE_LETTERS, ...TRACE_DIGITS];
  const nextLetterId = ordered[(ordered.findIndex((l) => l.id === letter.id) + 1) % ordered.length]?.id;

  async function handleCheck(accuracy: number, details: { dotsOk: boolean; inkEnough: boolean }) {
    setCoverage(accuracy);
    setDetails(details);
    const isPass = accuracy >= TRACE_PASS_COVERAGE && details.dotsOk && details.inkEnough;
    setPassed(isPass);
    if (accuracy <= 0.02) {
      // Nothing meaningful traced yet — nudge instead of discouraging.
      sfxTap();
    } else if (isPass) {
      sfxCorrect();
      void speakId('fx-praise-2');
    } else {
      sfxWrong();
    }
    if (isPass && !saved) {
      setSaved(true);
      await recordAttempt({
        studentId: student!.id!,
        module: 'handwriting',
        skill: `handwriting:${letter!.id}`,
        itemId: letter!.id,
        correct: tries === 0,
        attemptsUsed: tries + 1,
        responseTimeMs: 0,
        hintsUsed: 0,
      });
    }
  }

  function handleRetry() {
    setCoverage(null);
    setDetails(null);
    setPassed(false);
    setSaved(false);
    setTries((t) => t + 1);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">
          {letter.id.startsWith('digit-') ? 'عدد' : 'حرف'} {letter.name}
        </h1>
        <button
          type="button"
          onClick={() => {
            sfxTap();
            void speakId(traceAudioId(letter));
          }}
          aria-label={`شنیدن نام ${letter.name}`}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary transition hover:bg-indigo-100 active:scale-90"
        >
          <SpeakerIcon className="h-6 w-6" />
        </button>
        <span className="text-5xl font-black text-primary">{letter.char}</span>
      </div>

      <div className="mt-3">
        <TraceCanvas letter={letter} onCheck={handleCheck} />
      </div>

      {coverage !== null && (
        <Card className={`mt-4 text-center animate-pop ${passed ? 'bg-green-50' : 'bg-amber-50'}`}>
          <p className={`text-lg font-black ${passed ? 'text-success' : 'text-accent'}`}>
            {passed
              ? 'عالی بود! درست نوشتی'
              : coverage <= 0.02
                ? 'اول داخل مسیر بنویس، بعد «بررسی» را بزن'
                : !(details?.dotsOk ?? true)
                  ? 'دایره‌های زرد (نقطه‌های حرف) را هم بزن'
                  : !(details?.inkEnough ?? true)
                    ? 'کمی بیشتر بنویس — کل مسیر را پر کن'
                    : 'نزدیک بود، دوباره تلاش کن'}
          </p>
          {coverage > 0.02 && (
            <p className="mt-1 text-sm text-slate-500">
              دقت داخل مسیر: {toPersianDigits(Math.round(coverage * 100))}٪ (حداقل{' '}
              {toPersianDigits(TRACE_PASS_COVERAGE * 100)}٪)
            </p>
          )}
          <div className="mt-3 flex justify-center gap-2">
            <Button variant="success" onClick={handleRetry}>
              دوباره بنویس
            </Button>
            <Button variant="secondary" onClick={() => navigate(`/handwriting/${nextLetterId}`)}>
              حرف بعدی
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
