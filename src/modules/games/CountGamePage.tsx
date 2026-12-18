import { useEffect, useMemo, useRef, useState } from 'react';
import { generateMathQuiz } from '../../core/generators/math-generators';
import { addStars, checkAchievements, recordAttempt } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Dots } from '../../components/QuizRunner';
import { cancelPersianSpeech, speakIds } from '../../services/speech';
import { sfxCorrect, sfxWrong } from '../../services/audio';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StarsRow } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';

const ROUNDS = 8;
const TOTAL_SECONDS = 60;

export function CountGamePage() {
  const { student, loading } = useActiveStudent();
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const questions = useMemo(() => generateMathQuiz(seed, 1, 'counting', ROUNDS), [seed]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(TOTAL_SECONDS);
  const [finished, setFinished] = useState<{ stars: number } | null>(null);

  const question = questions[roundIdx];

  const finishRef = useRef<(() => Promise<void>) | null>(null);

  // Speak the prompt of each new round ("چند نقطه می‌بینی؟").
  useEffect(() => {
    if (finished) return;
    if (question?.speak?.length) void speakIds(question.speak);
    return () => cancelPersianSpeech();
  }, [question, finished]);

  useEffect(() => {
    if (finished) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          void finishRef.current?.();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [finished]);

  async function finish(score: number) {
    const stars = score >= 6 ? 3 : score >= 4 ? 2 : 1;
    setFinished({ stars });
    if (student?.id) {
      await recordAttempt({
        studentId: student.id,
        module: 'games',
        skill: 'count-game',
        itemId: 'count',
        correct: score >= ROUNDS / 2,
        attemptsUsed: 1,
        responseTimeMs: 0,
        hintsUsed: 0,
      });
      await addStars(student.id, stars);
      await checkAchievements(student.id);
    }
  }

  finishRef.current = () => finish(correctCount);

  function handleAnswer(optionIdx: number) {
    if (!question || finished) return;
    const isCorrect = optionIdx === question.answerIndex;
    const newScore = isCorrect ? correctCount + 1 : correctCount;
    if (isCorrect) {
      setCorrectCount(newScore);
      sfxCorrect();
    } else {
      sfxWrong();
    }

    if (roundIdx + 1 >= questions.length) {
      void finish(newScore);
    } else {
      setRoundIdx((i) => i + 1);
    }
  }

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  if (finished) {
    return (
      <div className="py-8 text-center">
        <Card className="animate-pop">
          <p className="text-5xl" aria-hidden="true">⏱️</p>
          <p className="mt-2 text-3xl font-black text-success">وقت تمام!</p>
          <p className="mt-2 text-slate-600">
            {toPersianDigits(correctCount)} از {toPersianDigits(ROUNDS)} را درست شمردی — {toPersianDigits(finished.stars)} ستاره
          </p>
          <StarsRow count={finished.stars} className="mt-3 justify-center text-4xl" />
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={() => window.location.reload()}>بازی دوباره</Button>
            <Button variant="secondary" onClick={() => window.history.back()}>
              بازگشت
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!question) return null;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">شمارش سریع</h1>
        <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-black text-danger">
          {toPersianDigits(secondsLeft)} ثانیه
        </span>
      </div>
      <div className="mt-2">
        <ProgressBar value={((secondsLeft / TOTAL_SECONDS) * 100)} color="bg-danger" />
      </div>

      <Card className="mt-4">
        <p className="text-center text-lg font-bold text-slate-700">{question.prompt}</p>
        <div className="mt-4 flex justify-center py-2">
          <Dots count={question.dotsCount ?? 0} />
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {question.options.map((option, i) => (
          <button
            key={`${question.id}-${i}`}
            type="button"
            onClick={() => handleAnswer(i)}
            className="min-h-14 rounded-2xl border-2 border-slate-200 bg-white px-2 py-3 text-3xl font-black transition hover:border-primary-light active:scale-95"
          >
            {option}
          </button>
        ))}
      </div>

      <p className="mt-3 text-center text-sm text-slate-400">
        امتیاز: {toPersianDigits(correctCount)} — سؤال {toPersianDigits(roundIdx + 1)} از {toPersianDigits(ROUNDS)}
      </p>
    </div>
  );
}
