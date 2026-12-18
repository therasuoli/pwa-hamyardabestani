import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { addStars, checkAchievements, recordAttempt } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { mulberry32, pickUnique, randInt, shuffle } from '../../utils/random';
import { cancelPersianSpeech, speakIds } from '../../services/speech';
import { sfxCorrect, sfxTap, sfxWrong } from '../../services/audio';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SpeakerIcon } from '../../components/QuizRunner';
import { StarsRow } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';

const ROUNDS = 10;

interface ListenRound {
  letterId: string;
  char: string;
  options: string[];
  answerIndex: number;
}

function buildRounds(seed: number): ListenRound[] {
  const rng = mulberry32(seed);
  const letters = pickUnique(rng, PERSIAN_ALPHABET, ROUNDS);
  return letters.map((letter) => {
    const distractors = shuffle(rng, PERSIAN_ALPHABET.filter((l) => l.id !== letter.id)).slice(0, 3);
    const options = shuffle(rng, [letter.char, ...distractors.map((l) => l.char)]);
    return {
      letterId: letter.id,
      char: letter.char,
      options,
      answerIndex: options.indexOf(letter.char),
    };
  });
}

/**
 * «گوش کن و پیدا کن» — a listening game that exercises the audio system:
 * the letter name is spoken (bundled Persian audio) and the child picks the
 * matching glyph among four options.
 */
export function ListenGamePage() {
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const rounds = useMemo(() => buildRounds(seed), [seed]);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [wrongIdx, setWrongIdx] = useState<number | null>(null);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [attemptsThisRound, setAttemptsThisRound] = useState(0);
  const [done, setDone] = useState<{ stars: number } | null>(null);

  const round = rounds[index];

  // Speak the letter name when the round starts and on demand.
  useEffect(() => {
    if (round && !done) void speakIds([`letter-${round.letterId}`]);
    return () => cancelPersianSpeech();
  }, [round, done]);

  useEffect(() => () => cancelPersianSpeech(), []);

  async function finish(firstTry: number) {
    const stars = firstTry >= 8 ? 3 : firstTry >= 5 ? 2 : 1;
    setDone({ stars });
    if (student?.id) {
      await recordAttempt({
        studentId: student.id,
        module: 'games',
        skill: 'listen-find',
        itemId: 'listen-find',
        correct: firstTry >= ROUNDS / 2,
        attemptsUsed: 1,
        responseTimeMs: 0,
        hintsUsed: 0,
      });
      await addStars(student.id, stars);
      await checkAchievements(student.id);
    }
  }

  async function handleSelect(optionIdx: number) {
    if (!round || done || selected !== null) return;
    setSelected(optionIdx);
    if (optionIdx !== round.answerIndex) {
      setWrongIdx(optionIdx);
      setAttemptsThisRound((a) => a + 1);
      sfxWrong();
      setTimeout(() => {
        setWrongIdx(null);
        setSelected(null);
      }, 700);
      return;
    }

    sfxCorrect();
    const firstTry = attemptsThisRound === 0;
    const newFirstTry = firstTryCorrect + (firstTry ? 1 : 0);
    setFirstTryCorrect(newFirstTry);
    if (student?.id) {
      await recordAttempt({
        studentId: student.id,
        module: 'games',
        skill: 'listen-find',
        itemId: round.letterId,
        correct: firstTry,
        attemptsUsed: attemptsThisRound + 1,
        responseTimeMs: 0,
        hintsUsed: 0,
      });
    }

    setTimeout(async () => {
      if (index + 1 >= rounds.length) {
        await finish(newFirstTry);
      } else {
        setIndex((i) => i + 1);
        setSelected(null);
        setAttemptsThisRound(0);
      }
    }, 700);
  }

  function replay() {
    sfxTap();
    if (round) void speakIds([`letter-${round.letterId}`]);
  }

  function reset() {
    setSeed(Math.floor(Math.random() * 1_000_000_000));
    setIndex(0);
    setSelected(null);
    setWrongIdx(null);
    setFirstTryCorrect(0);
    setAttemptsThisRound(0);
    setDone(null);
  }

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  if (done) {
    return (
      <div className="py-8 text-center">
        <Card className="animate-pop">
          <p className="text-5xl" aria-hidden="true">🎧</p>
          <p className="mt-2 text-3xl font-black text-success">بازی تمام شد!</p>
          <p className="mt-2 text-slate-600">
            {toPersianDigits(firstTryCorrect)} از {toPersianDigits(ROUNDS)} صدا را درست پیدا کردی —{' '}
            {toPersianDigits(done.stars)} ستاره
          </p>
          <StarsRow count={done.stars} className="mt-3 justify-center text-4xl" />
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={reset}>بازی دوباره</Button>
            <Button variant="secondary" onClick={() => window.history.back()}>
              بازگشت
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!round) return null;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">گوش کن و پیدا کن</h1>
        <span className="text-sm font-bold text-slate-500">
          {toPersianDigits(index + 1)} از {toPersianDigits(ROUNDS)}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-500">صدا را گوش کن و حرف درست را انتخاب کن.</p>

      <Card className="mt-4 text-center">
        <button
          type="button"
          onClick={replay}
          className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-l from-primary to-violet-500 text-white shadow-toy transition hover:scale-105 active:scale-95"
          aria-label="پخش دوباره صدا"
        >
          <SpeakerIcon className="h-12 w-12" />
        </button>
        <p className="mt-3 text-sm font-bold text-slate-400">برای شنیدن دوباره، روی بلندگو بزن</p>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {round.options.map((option, i) => {
          const isCorrect = selected === i && i === round.answerIndex;
          const isWrong = wrongIdx === i;
          let cls = 'border-slate-200 bg-white hover:border-primary-light';
          if (isCorrect) cls = 'border-success bg-success text-white';
          else if (isWrong) cls = 'border-danger bg-danger text-white animate-shake';
          return (
            <button
              key={`${round.letterId}-${i}`}
              type="button"
              onClick={() => void handleSelect(i)}
              disabled={wrongIdx !== null || (selected !== null && selected !== i)}
              className={`min-h-20 rounded-3xl border-2 px-3 py-3 text-4xl font-black shadow-sm transition active:scale-95 ${cls}`}
            >
              {option}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-center text-sm text-slate-400">امتیاز: {toPersianDigits(firstTryCorrect)}</p>
      <div className="mt-2 text-center">
        <Link to="/games" className="text-xs font-bold text-slate-400 hover:text-slate-600">
          بازگشت به بازی‌ها
        </Link>
      </div>
    </div>
  );
}
