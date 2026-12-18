import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { addStars, checkAchievements, recordAttempt } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { mulberry32, pickUnique, shuffle } from '../../utils/random';
import { speakId } from '../../services/speech';
import { sfxCorrect, sfxTap, sfxWrong } from '../../services/audio';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarsRow } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';

/** char → letter audio id (e.g. «ب» → letter-be). */
const CHAR_TO_ID = new Map(PERSIAN_ALPHABET.map((l) => [l.char, l.id]));

interface MemoryCard {
  key: string;
  char: string;
}

function starsForMoves(moves: number): number {
  if (moves <= 10) return 3;
  if (moves <= 18) return 2;
  return 1;
}

export function MemoryGamePage() {
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));

  const cards = useMemo<MemoryCard[]>(() => {
    const rng = mulberry32(seed);
    const letters = pickUnique(rng, PERSIAN_ALPHABET.map((l) => l.char), 8);
    return shuffle(rng, [...letters, ...letters]).map((char, i) => ({
      key: `${seed}-${i}`,
      char,
    }));
  }, [seed]);

  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<{ stars: number } | null>(null);
  const [busy, setBusy] = useState(false);

  function reset(newSeed?: number) {
    setSeed(newSeed ?? Math.floor(Math.random() * 1_000_000_000));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setResult(null);
  }

  async function finishGame(finalMoves: number, stars: number) {
    setResult({ stars });
    void speakId('fx-done');
    if (student?.id) {
      await recordAttempt({
        studentId: student.id,
        module: 'games',
        skill: 'memory-game',
        itemId: 'memory',
        correct: true,
        attemptsUsed: 1,
        responseTimeMs: 0,
        hintsUsed: 0,
      });
      await addStars(student.id, stars);
      await checkAchievements(student.id);
    }
  }

  function handleFlip(i: number) {
    if (busy || result) return;
    if (flipped.includes(i) || matched.includes(i)) return;
    if (flipped.length === 2) return;

    sfxTap();
    // Hear the letter name as the card is revealed — reinforces learning.
    void speakId(`letter-${CHAR_TO_ID.get(cards[i].char) ?? ''}`);
    const next = [...flipped, i];
    setFlipped(next);
    if (next.length < 2) return;

    setBusy(true);
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (cards[a].char === cards[b].char) {
      const newMatched = [...matched, a, b];
      sfxCorrect();
      setTimeout(() => {
        setMatched(newMatched);
        setFlipped([]);
        setBusy(false);
        if (newMatched.length === cards.length) {
          const stars = starsForMoves(moves + 1);
          void finishGame(moves + 1, stars);
        }
      }, 350);
    } else {
      sfxWrong();
      setTimeout(() => {
        setFlipped([]);
        setBusy(false);
      }, 800);
    }
  }

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  if (result) {
    return (
      <div className="py-8 text-center">
        <Card className="animate-pop">
          <p className="text-5xl" aria-hidden="true">🎉</p>
          <p className="mt-2 text-3xl font-black text-success">همه جفت‌ها پیدا شد!</p>
          <p className="mt-2 text-slate-600">
            با {toPersianDigits(moves)} حرکت — {toPersianDigits(result.stars)} ستاره گرفتی
          </p>
          <StarsRow count={result.stars} className="mt-3 justify-center text-4xl" />
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={() => reset()}>بازی دوباره</Button>
            <Button variant="secondary" onClick={() => window.history.back()}>
              بازگشت
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">بازی حافظه</h1>
        <span className="text-sm font-bold text-slate-500">حرکت‌ها: {toPersianDigits(moves)}</span>
      </div>
      <p className="mt-1 text-sm text-slate-500">کارت‌ها را برگردان و ۸ جفت حرف یکسان را پیدا کن.</p>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {cards.map((card, i) => {
          const revealed = flipped.includes(i) || matched.includes(i);
          const isMatched = matched.includes(i);
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleFlip(i)}
              className="aspect-square"
              aria-label={revealed ? `حرف ${card.char}` : 'کارت بسته'}
            >
              <div className={`flip-inner ${revealed ? 'is-flipped' : ''}`}>
                <div className={`flip-face bg-gradient-to-l from-primary to-violet-500 text-4xl font-black text-white shadow-card`}>؟</div>
                <div
                  className={`flip-face flip-back text-4xl font-black ${
                    isMatched ? 'bg-green-100 text-success' : 'bg-white text-primary border-2 border-primary-soft'
                  }`}
                >
                  {card.char}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
