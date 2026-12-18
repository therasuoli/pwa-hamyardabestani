import { useEffect, useMemo, useRef, useState } from 'react';
import type { ModuleName, QuizQuestion, QuizSummary } from '../types';
import { shapeById } from '../content/colors-shapes';
import { addStars, checkAchievements, recordAttempt } from '../services/db';
import { sfxCorrect, sfxTap, sfxWrong } from '../services/audio';
import { cancelPersianSpeech, speakIds, speakPersian, speakPraise, speakTryAgain } from '../services/speech';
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

/** Replays the spoken prompt for the current question. */
export function SpeakButton({ speak, label = 'پخش صدا' }: { speak?: string[]; label?: string }) {
  if (!speak || speak.length === 0) return null;
  return (
    <button
      type="button"
      onClick={() => void speakIds(speak)}
      aria-label={label}
      title={label}
      className="absolute left-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-xl shadow-sm transition hover:bg-indigo-100 active:scale-90"
    >
      <SpeakerIcon />
    </button>
  );
}

export function SpeakerIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M11 5 6.5 9H3v6h3.5L11 19V5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 8.8a4.4 4.4 0 0 1 0 6.4M18.2 6.3a8 8 0 0 1 0 11.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** CSS-only confetti rain for celebration screens. */
export function Confetti({ pieces = 28 }: { pieces?: number }) {
  const confetti = useMemo(() => {
    const colors = ['#4f46e5', '#f59e0b', '#16a34a', '#ec4899', '#0ea5e9', '#f97316'];
    return Array.from({ length: pieces }, (_, i) => {
      const rng = mulberrySeed(i * 7919 + 13);
      return {
        id: i,
        left: 4 + rng() * 92,
        delay: rng() * 1.6,
        duration: 2.2 + rng() * 1.6,
        size: 8 + rng() * 8,
        color: colors[i % colors.length],
        round: rng() > 0.5,
      };
    });
  }, [pieces]);
  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden" aria-hidden="true">
      {confetti.map((c) => (
        <span
          key={c.id}
          className="confetti-piece"
          style={{
            left: `${c.left}%`,
            width: c.size,
            height: c.size * (c.round ? 1 : 1.6),
            background: c.color,
            borderRadius: c.round ? '50%' : '2px',
            animationDelay: `${c.delay}s`,
            animationDuration: `${c.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Tiny deterministic PRNG for stable confetti layouts. */
function mulberrySeed(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Neutral fill for "find the shape" options. */
const SHAPE_NEUTRAL_FILL = '#94a3b8';

/**
 * Render one quiz option according to the question's optionKind:
 * a color swatch, a shape glyph (optionally filled with a color), or text.
 */
export function OptionContent({ question, index }: { question: QuizQuestion; index: number }) {
  const option = question.options[index];
  const media = question.optionMedia?.[index];
  const kind = question.optionKind ?? 'text';

  if (kind === 'color') {
    return (
      <span
        aria-hidden="true"
        className="mx-auto block h-14 w-14 rounded-2xl ring-2 ring-slate-200 ring-inset"
        style={{ backgroundColor: media ?? '#ffffff' }}
      />
    );
  }

  if (kind === 'shape' || kind === 'shape-color') {
    const [shapeId, hex] = (media ?? `${option}:`).split(':');
    const shape = shapeById(shapeId);
    const fill = kind === 'shape-color' && hex ? hex : SHAPE_NEUTRAL_FILL;
    return (
      <svg
        viewBox="0 0 100 100"
        className="mx-auto h-16 w-16"
        style={{ fill }}
        role="img"
        aria-label={option}
        // Static, app-authored SVG inner markup from content/colors-shapes.ts.
        dangerouslySetInnerHTML={{ __html: shape?.svg ?? '<circle cx="50" cy="50" r="38"/>' }}
      />
    );
  }

  return <>{option}</>;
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
 * end and unlocks achievements. Every question is spoken aloud with the AI
 * voice (like «دانشیار هوشمند», bundled Persian audio as offline fallback)
 * and answers get sound feedback.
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

  // Speak every new question automatically — AI questions carry plain text
  // for the unified AI speaker, bundled ones keep their audio-id sequence
  // (AI voice + bundled MP3 fallback). Stops audio when leaving.
  useEffect(() => {
    if (question?.speakText) void speakPersian(question.speakText);
    else if (question?.speak?.length) void speakIds(question.speak);
    return () => cancelPersianSpeech();
  }, [question]);

  useEffect(() => () => cancelPersianSpeech(), []);

  async function handleSelect(optionIdx: number) {
    if (!question || selected !== null) return;
    setSelected(optionIdx);
    if (optionIdx !== question.answerIndex) {
      setWrongIdx(optionIdx);
      setAttemptsUsed((a) => a + 1);
      sfxWrong();
      window.setTimeout(() => void speakTryAgain(), 350);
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
    sfxCorrect();
    window.setTimeout(() => void speakPraise(), 400);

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
    sfxTap();
    setShowHint(true);
    setHintsUsed((h) => h + 1);
  }

  if (done) {
    return (
      <div className="py-8 text-center">
        {done.bonusStars > 0 && <Confetti />}
        <Card className="animate-pop relative">
          <p className="text-5xl" aria-hidden="true">
            {done.bonusStars >= 3 ? '🏆' : done.bonusStars >= 1 ? '🎉' : '🌟'}
          </p>
          <p className="mt-2 text-3xl font-black text-success">آفرین!</p>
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

      <Card className="relative mt-4">
        <SpeakButton speak={question.speak} label="پخش دوباره صورت سؤال" />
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
        {selected !== null && selected === question.answerIndex && (
          <span
            className="animate-pop absolute -top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-success text-2xl text-white shadow-lg"
            aria-hidden="true"
          >
            ✓
          </span>
        )}
        {wrongIdx !== null && (
          <span
            className="animate-pop absolute -top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-danger text-2xl text-white shadow-lg"
            aria-hidden="true"
          >
            ✗
          </span>
        )}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {question.options.map((option, i) => {
          const isCorrect = selected === i && i === question.answerIndex;
          const isWrong = wrongIdx === i;
          const visual = question.optionKind && question.optionKind !== 'text';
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
              aria-label={visual ? option : undefined}
              className={`flex min-h-20 items-center justify-center rounded-3xl border-2 px-3 py-3 text-3xl font-black shadow-sm transition active:scale-95 ${cls}`}
            >
              <OptionContent question={question} index={i} />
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
