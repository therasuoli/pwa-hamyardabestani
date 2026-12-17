import { useRef, useState } from 'react';
import type { ModuleName, QuizQuestion, QuizSummary } from '../types';
import { addStars, checkAchievements, recordAttempt } from '../services/db';
import { starsForQuizSummary } from '../core/scoring';
import { toPersianDigits } from '../utils/persian';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { ProgressBar } from './ui/ProgressBar';
import { StarsRow } from './ui/StarBadge';

export function Dots({ count, className = '' }: { count: number; className?: string }) {
  return (
    <div className={`flex max-w-xs flex-wrap justify-center gap-2 ${className}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-4 w-4 rounded-full bg-primary" aria-hidden="true" />
      ))}
    </div>
  );
}

interface QuizRunnerProps {
  title: string;
  questions: QuizQuestion[];
  studentId: number;
  module: ModuleName;
  onExit: () => void;
  onRestart: () => void;
}

/**
 * Shared quiz engine: renders questions, records every answer as an attempt
 * (first-try correctness, response time, hints), awards bonus stars at the
 * end and unlocks achievements.
 */
export function QuizRunner({ title, questions, studentId, module, onExit, onRestart }: QuizRunnerProps) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [done, setDone] = useState<QuizSummary | null>(null);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const questionStart = useRef(Date.now());

  const question = questions[index];

  async function handleSelect(optionIdx: number) {
    if (!question || selected !== null) return;
    setSelected(optionIdx);
    if (optionIdx !== question.answerIndex) {
      setWrongIdx(optionIdx);
      setAttemptsUsed((a) => a + 1);
      setTimeout(() => {
        setWrongIdx(null);
        setSelected(null);
      }, 700);
      return;
    }

    const firstTry = attemptsUsed === 0;
    const responseTimeMs = Date.now() - questionStart.current;
    const newFirstTryCorrect = firstTryCorrect + (firstTry ? 1 : 0);
    setFirstTryCorrect(newFirstTryCorrect);

    await recordAttempt({
      studentId,
      module,
      skill: question.skill,
      itemId: question.id,
      correct: firstTry,
      attemptsUsed: attemptsUsed + 1,
      responseTimeMs,
      hintsUsed,
    });

    setTimeout(async () => {
      if (index + 1 >= questions.length) {
        const bonus = starsForQuizSummary(questions.length, newFirstTryCorrect);
        await addStars(studentId, bonus);
        await checkAchievements(studentId);
        setDone({ total: questions.length, firstTryCorrect: newFirstTryCorrect, bonusStars: bonus });
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
        setAttemptsUsed(0);
        setHintsUsed(0);
        setShowHint(false);
        questionStart.current = Date.now();
      }
    }, 800);
  }

  function handleHint() {
    if (showHint || !question?.hint) return;
    setShowHint(true);
    setHintsUsed((h) => h + 1);
  }

  if (done) {
    return (
      <div className="py-8 text-center">
        <Card className="animate-pop">
          <p className="text-3xl font-black text-success">آفرین!</p>
          <p className="mt-3 text-slate-600">
            {toPersianDigits(done.firstTryCorrect)} از {toPersianDigits(done.total)} سؤال را در اولین تلاش درست جواب دادی
          </p>
          <div className="mt-4 flex flex-col items-center gap-1">
            <StarsRow count={done.bonusStars} className="text-3xl" />
            <p className="text-sm font-bold text-accent">
              {done.bonusStars > 0 ? `${toPersianDigits(done.bonusStars)} ستاره جایزه گرفتی` : 'دفعه بعد بهتر می‌شود'}
            </p>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={onRestart}>دوباره</Button>
            <Button variant="secondary" onClick={onExit}>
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
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-black text-slate-800">{title}</h1>
        <span className="text-sm font-bold text-slate-500">
          {toPersianDigits(index + 1)} از {toPersianDigits(questions.length)}
        </span>
      </div>
      <ProgressBar value={((index + (selected !== null ? 1 : 0)) / questions.length) * 100} />

      <Card className="mt-4">
        <p className="text-center text-lg font-bold text-slate-700">{question.prompt}</p>
        <div className="mt-4 flex min-h-28 items-center justify-center" dir="ltr">
          {question.promptKind === 'letter' && (
            <span className="text-8xl font-black text-primary" dir="rtl">
              {question.display}
            </span>
          )}
          {question.promptKind === 'expression' && (
            <span className="text-5xl font-black text-slate-800">{question.display}</span>
          )}
          {question.promptKind === 'word' && (
            <span className="text-6xl font-black tracking-widest text-slate-800" dir="rtl">
              {question.display}
            </span>
          )}
          {question.promptKind === 'dots' && <Dots count={question.dotsCount ?? 0} />}
        </div>
        {showHint && question.hint && (
          <p className="mt-3 rounded-xl bg-accent-soft p-3 text-center text-sm font-bold text-accent" dir="rtl">
            {question.hint}
          </p>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {question.options.map((option, i) => {
          const isCorrect = selected === i && i === question.answerIndex;
          const isWrong = wrongIdx === i;
          let cls = 'border-slate-200 bg-white hover:border-primary-light';
          if (isCorrect) cls = 'border-success bg-success text-white';
          else if (isWrong) cls = 'border-danger bg-danger text-white animate-shake';
          else if (selected === i) cls = 'border-primary-light bg-primary-soft';
          return (
            <button
              key={`${question.id}-${i}`}
              type="button"
              onClick={() => handleSelect(i)}
              disabled={wrongIdx !== null || (selected !== null && selected !== i)}
              className={`min-h-16 rounded-2xl border-2 px-3 py-3 text-3xl font-black transition ${cls}`}
            >
              {option}
            </button>
          );
        })}
      </div>

      <div className="mt-4 text-center">
        {question.hint && !showHint ? (
          <Button variant="ghost" onClick={handleHint}>
            راهنما می‌خواهم
          </Button>
        ) : (
          <span className="text-sm text-slate-400">
            {wrongIdx !== null ? 'اشتباه بود، دوباره تلاش کن!' : 'گزینه درست را انتخاب کن'}
          </span>
        )}
      </div>
    </div>
  );
}
