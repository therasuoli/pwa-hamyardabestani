import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { TRACE_LETTERS, TRACE_PASS_COVERAGE, findTraceLetter } from '../../content/handwriting';
import { recordAttempt } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { cancelSpeech, playId, sfxCorrect, sfxTap, sfxWrong, speakLetter } from '../../services/audio';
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
  const [passed, setPassed] = useState(false);
  const [tries, setTries] = useState(0);
  const [saved, setSaved] = useState(false);

  // Greet the child with the letter name when the page opens.
  const letterId = letter?.id;
  useEffect(() => {
    if (letterId) void speakLetter(letterId);
    return () => cancelSpeech();
  }, [letterId]);

  // Moving to another letter (via "حرف بعدی") must start a fresh attempt.
  useEffect(() => {
    setCoverage(null);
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

  // Next letter in the fixed practice order (wraps around at the end).
  const nextLetterId =
    TRACE_LETTERS[(TRACE_LETTERS.findIndex((l) => l.id === letter.id) + 1) % TRACE_LETTERS.length]?.id;

  async function handleCheck(cov: number) {
    setCoverage(cov);
    const isPass = cov >= TRACE_PASS_COVERAGE;
    setPassed(isPass);
    if (isPass) {
      sfxCorrect();
      void playId('fx-praise-2');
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
    setPassed(false);
    setSaved(false);
    setTries((t) => t + 1);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">حرف {letter.name}</h1>
        <button
          type="button"
          onClick={() => {
            sfxTap();
            void speakLetter(letter.id);
          }}
          aria-label={`شنیدن نام حرف ${letter.name}`}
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
            {passed ? 'عالی بود! حرف را درست نوشتی' : 'نزدیک بود، دوباره تلاش کن'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            نزدیکی به مسیر: {toPersianDigits(Math.round(coverage * 100))}٪ (حداقل {toPersianDigits(TRACE_PASS_COVERAGE * 100)}٪)
          </p>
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
