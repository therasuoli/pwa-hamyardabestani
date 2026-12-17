import type { QuizQuestion } from '../../types';
import { mulberry32, randInt, type Rng } from '../../utils/random';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { READING_WORDS } from '../../content/reading-words';

function genMissingLetter(rng: Rng, index: number): QuizQuestion {
  const entry = READING_WORDS[randInt(rng, 0, READING_WORDS.length - 1)];
  const missingIdx = randInt(rng, 0, entry.word.length - 1);
  const correct = entry.word[missingIdx];
  const pool = PERSIAN_ALPHABET.map((l) => l.char);
  const distractors = pool.filter((c) => c !== correct);
  const options: string[] = [correct];
  while (options.length < 4) {
    const pick = distractors[randInt(rng, 0, distractors.length - 1)];
    if (!options.includes(pick)) options.push(pick);
  }
  // rotate order deterministically
  const start = randInt(rng, 0, options.length - 1);
  const ordered = [...options.slice(start), ...options.slice(0, start)];
  const display = `${entry.word.slice(0, missingIdx)}＿${entry.word.slice(missingIdx + 1)}`;
  return {
    id: `reading-missing-${index}`,
    skill: 'missing-letter',
    prompt: 'کدام حرف جای خالی این کلمه را پر می‌کند؟',
    promptKind: 'word',
    display,
    options: ordered,
    answerIndex: ordered.indexOf(correct),
    hint: entry.hint || undefined,
    speak: ['prompt-missing-letter'],
  };
}

/** Word-builder quiz: find the missing letter of a real Persian word. */
export function generateReadingQuiz(seed: number, count = 8): QuizQuestion[] {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => genMissingLetter(rng, i + 1));
}
