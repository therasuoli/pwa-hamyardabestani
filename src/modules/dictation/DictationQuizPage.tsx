import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { dictationWordsForGrade } from '../../content/dictation';
import {
  cancelSpeech,
  playPraise,
  playTryAgain,
  sfxCorrect,
  sfxTap,
  sfxWrong,
} from '../../services/audio';
import { loadAiDictation, playDictationWord } from '../../services/ai-content';
import { cancelPersianSpeech } from '../../services/speech';
import { addStars, checkAchievements, recordAttempt } from '../../services/db';
import { starsForQuizSummary } from '../../core/scoring';
import { mulberry32, shuffle } from '../../utils/random';
import { toPersianDigits } from '../../utils/persian';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Confetti } from '../../components/QuizRunner';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StarsRow } from '../../components/ui/StarBadge';
import { SpeakerIcon } from '../../components/QuizRunner';
import type { Grade } from '../../types';

const GRADES: Grade[] = [1, 2, 3, 4, 5, 6];

interface Tile {
  key: string;
  letter: string;
}

/**
 * آزمون املا: کلمه گفته می‌شود، بچه آن را از کاشی‌های حرف می‌سازد.
 * دو حرفِ مزاحم (از خطاهای رایج املایی) بین کاشی‌ها پنهان شده‌اند.
 */
export function DictationQuizPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();

  const gradeParam = Number(params.get('grade')) as Grade;
  const grade: Grade = GRADES.includes(gradeParam) ? gradeParam : (student?.grade ?? 1);
  // «ai=1» → the fresh word list the tutor generated this session (strictly
  // re-validated). Without it, the original bundled words are used — the
  // classic offline quiz is byte-for-byte unchanged.
  const aiParam = params.get('ai') === '1';
  const aiWords = useMemo(() => (aiParam ? loadAiDictation(grade) : null), [aiParam, grade]);

  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const words = useMemo(() => {
    const rng = mulberry32(seed);
    return shuffle(rng, aiWords ?? dictationWordsForGrade(grade));
  }, [seed, grade, aiWords]);

  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Tile[]>([]);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [done, setDone] = useState<{ total: number; firstTryCorrect: number; bonusStars: number } | null>(null);
  const questionStart = useRef(Date.now());

  const word = words[index];

  // Speak the dictation word on every new question; stop when leaving.
  // Bundled words play their MP3; AI words are spoken on the fly (TTS chain).
  useEffect(() => {
    if (word) void playDictationWord(word);
    return () => {
      cancelSpeech();
      cancelPersianSpeech(); // AI words are spoken by the speech service
    };
  }, [word]);

  // Deterministic tile layout per question: word letters + 2 distractors.
  const tiles = useMemo<Tile[]>(() => {
    if (!word) return [];
    const rng = mulberry32(seed + index * 7919);
    const chars = [...word.word];
    const distractors = word.distractors.slice(0, 2);
    return shuffle(rng, [...chars, ...distractors]).map((letter, i) => ({ key: `${index}-${i}`, letter }));
  }, [word, index, seed]);

  useEffect(
    () => () => {
      cancelSpeech();
      cancelPersianSpeech();
    },
    [],
  );

  const wordComplete = word ? picked.length === [...word.word].length : false;

  async function handleCorrect() {
    if (!word || !student?.id) return;
    const firstTry = attemptsUsed === 0;
    const responseTimeMs = Date.now() - questionStart.current;
    const newFirstTryCorrect = firstTryCorrect + (firstTry ? 1 : 0);
    setFirstTryCorrect(newFirstTryCorrect);
    sfxCorrect();
    window.setTimeout(() => void playPraise(), 400);

    await recordAttempt({
      studentId: student.id,
      module: 'dictation',
      skill: `dictation:grade-${grade}`,
      itemId: word.id,
      correct: firstTry,
      attemptsUsed: attemptsUsed + 1,
      responseTimeMs,
      hintsUsed,
    });

    window.setTimeout(async () => {
      if (index + 1 >= words.length) {
        const bonus = starsForQuizSummary(words.length, newFirstTryCorrect);
        await addStars(student.id!, bonus);
        await checkAchievements(student.id!);
        setDone({ total: words.length, firstTryCorrect: newFirstTryCorrect, bonusStars: bonus });
      } else {
        setIndex((i) => i + 1);
        setPicked([]);
        setAttemptsUsed(0);
        setHintsUsed(0);
        setShowHint(false);
        questionStart.current = Date.now();
      }
    }, 900);
  }

  function handleTilePick(tile: Tile) {
    if (!word || wrongFlash || (picked.length > 0 && picked.some((p) => p.key === tile.key))) return;
    if (wordComplete) return;
    sfxTap();
    const next = [...picked, tile];
    setPicked(next);
    if (next.length === [...word.word].length) {
      const built = next.map((p) => p.letter).join('');
      if (built === word.word) {
        void handleCorrect();
      } else {
        setWrongFlash(true);
        sfxWrong();
        window.setTimeout(() => void playTryAgain(), 350);
        window.setTimeout(() => {
          setWrongFlash(false);
          setPicked([]);
        }, 900);
      }
    }
  }

  function handleUndo() {
    if (picked.length === 0 || wrongFlash) return;
    sfxTap();
    setPicked((p) => p.slice(0, -1));
  }

  function handleHint() {
    if (showHint || !word) return;
    sfxTap();
    setShowHint(true);
    setHintsUsed((h) => h + 1);
  }

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  if (!student?.id) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای انجام آزمون املا اول پروفایل انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  if (done) {
    return (
      <div className="py-8 text-center">
        {done.bonusStars > 0 && <Confetti />}
        <Card className="animate-pop relative">
          <p className="text-5xl" aria-hidden="true">
            {done.bonusStars >= 3 ? '🏆' : done.bonusStars >= 1 ? '🎉' : '🌟'}
          </p>
          <p className="mt-2 text-3xl font-black text-success">دیکته‌ات عالی بود!</p>
          <p className="mt-3 text-slate-600">
            {toPersianDigits(done.firstTryCorrect)} از {toPersianDigits(done.total)} کلمه را در اولین تلاش درست ساختی
          </p>
          <div className="mt-4 flex flex-col items-center gap-1">
            <StarsRow count={done.bonusStars} className="text-3xl" />
            <p className="text-sm font-bold text-accent">
              {done.bonusStars > 0 ? `${toPersianDigits(done.bonusStars)} ستاره جایزه گرفتی` : 'دفعه بعد بهتر می‌شود'}
            </p>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Button
              onClick={() => {
                setSeed(Math.floor(Math.random() * 1_000_000_000));
                setIndex(0);
                setPicked([]);
                setAttemptsUsed(0);
                setHintsUsed(0);
                setShowHint(false);
                setFirstTryCorrect(0);
                setDone(null);
                questionStart.current = Date.now();
              }}
            >
              دوباره
            </Button>
            <Button variant="secondary" onClick={() => navigate('/dictation')}>
              بازگشت
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!word) return null;

  const slots = [...word.word];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-black text-slate-800">
          {aiWords ? 'آزمون املا با دانشیار هوشمند' : 'آزمون املا'} — پایه {toPersianDigits(grade)}
        </h1>
        <span className="text-sm font-bold text-slate-500">
          {toPersianDigits(index + 1)} از {toPersianDigits(words.length)}
        </span>
      </div>
      <ProgressBar value={((index + (wordComplete ? 1 : 0)) / words.length) * 100} />

      <Card className="relative mt-4">
        <button
          type="button"
          onClick={() => void playDictationWord(word)}
          aria-label="پخش دوباره کلمه"
          title="پخش دوباره کلمه"
          className="absolute left-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary shadow-sm transition hover:bg-indigo-100 active:scale-90"
        >
          <SpeakerIcon />
        </button>

        <p className="text-center text-lg font-bold text-slate-700">گوش کن و کلمه را بساز</p>

        {/* Answer slots — each picked letter sits in its own box (RTL). */}
        <div dir="rtl" className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {slots.map((_, i) => {
            const t = picked[i];
            return (
              <span
                key={i}
                className={`flex h-12 w-11 items-center justify-center rounded-xl border-2 text-2xl font-black ${
                  t
                    ? wrongFlash
                      ? 'animate-shake border-danger bg-red-50 text-danger'
                      : 'border-success bg-green-50 text-slate-800'
                    : 'border-dashed border-slate-300 bg-white text-slate-300'
                }`}
              >
                {t?.letter ?? '؟'}
              </span>
            );
          })}
        </div>

        {showHint && (
          <p className="mt-3 rounded-xl bg-accent-soft p-3 text-center text-sm font-bold text-accent">
            راهنما: {word.hint} — با حرف «{[...word.word][0]}» شروع می‌شود و {toPersianDigits(slots.length)} حرف دارد.
          </p>
        )}

        {wordComplete && !wrongFlash && (
          <p className="mt-3 text-center text-sm font-black text-success">درست بود! آفرین…</p>
        )}
      </Card>

      {/* Letter tiles — word letters + hidden distractors, shuffled. */}
      <div dir="rtl" className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {tiles.map((tile) => {
          const usedIndex = picked.findIndex((p) => p.key === tile.key);
          const used = usedIndex >= 0;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => handleTilePick(tile)}
              disabled={used || wordComplete}
              aria-label={`حرف ${tile.letter}`}
              className={`flex h-14 items-center justify-center rounded-2xl border-2 text-3xl font-black shadow-sm transition active:scale-95 ${
                used
                  ? 'border-success bg-success/10 text-success opacity-40'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-primary-light'
              }`}
            >
              {tile.letter}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button variant="secondary" onClick={handleUndo} disabled={picked.length === 0 || wrongFlash}>
          برگردان
        </Button>
        <Button variant="ghost" onClick={handleHint} disabled={showHint}>
          راهنما می‌خواهم
        </Button>
      </div>
    </div>
  );
}
