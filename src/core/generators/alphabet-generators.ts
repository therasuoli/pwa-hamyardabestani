import type { QuizQuestion } from '../../types';
import { mulberry32, shuffle, randInt, type Rng } from '../../utils/random';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { READING_WORDS } from '../../content/reading-words';

export type AlphabetSkill =
  | 'letter-name'
  | 'find-letter'
  | 'next-letter'
  | 'first-letter-of-word'
  | 'missing-letter';

function makeOptions(
  rng: Rng,
  correct: string,
  pool: readonly string[],
): { options: string[]; answerIndex: number } {
  const distractors = shuffle(rng, pool.filter((p) => p !== correct)).slice(0, 3);
  const options = shuffle(rng, [correct, ...distractors]);
  return { options, answerIndex: options.indexOf(correct) };
}

function genLetterName(rng: Rng, index: number): QuizQuestion {
  const letter = PERSIAN_ALPHABET[randInt(rng, 0, PERSIAN_ALPHABET.length - 1)];
  const { options, answerIndex } = makeOptions(
    rng,
    letter.name,
    PERSIAN_ALPHABET.map((l) => l.name),
  );
  return {
    id: `letter-name-${index}`,
    skill: 'letter-name',
    prompt: 'نام این حرف چیست؟',
    promptKind: 'letter',
    display: letter.char,
    options,
    answerIndex,
    hint: `حرف ${letter.char} را «${letter.name}» می‌خوانیم`,
    speak: ['prompt-letter-name'],
  };
}

function genFindLetter(rng: Rng, index: number): QuizQuestion {
  const letter = PERSIAN_ALPHABET[randInt(rng, 0, PERSIAN_ALPHABET.length - 1)];
  const { options, answerIndex } = makeOptions(
    rng,
    letter.char,
    PERSIAN_ALPHABET.map((l) => l.char),
  );
  return {
    id: `find-letter-${index}`,
    skill: 'find-letter',
    prompt: `کدام حرف «${letter.name}» است؟`,
    promptKind: 'text',
    options,
    answerIndex,
    hint: `«${letter.name}» در کلمه «${letter.exampleWord}» شنیده می‌شود`,
    speak: [`prompt-find-letter-${letter.id}`],
  };
}

function genNextLetter(rng: Rng, index: number): QuizQuestion {
  const idx = randInt(rng, 1, PERSIAN_ALPHABET.length - 1);
  const prev = PERSIAN_ALPHABET[idx - 1];
  const next = PERSIAN_ALPHABET[idx];
  const { options, answerIndex } = makeOptions(
    rng,
    next.char,
    PERSIAN_ALPHABET.map((l) => l.char),
  );
  return {
    id: `next-letter-${index}`,
    skill: 'next-letter',
    prompt: 'در الفبای فارسی، بعد از این حرف کدام حرف می‌آید؟',
    promptKind: 'letter',
    display: prev.char,
    options,
    answerIndex,
    speak: ['prompt-next-letter', `letter-${prev.id}`],
  };
}

function genFirstLetterOfWord(rng: Rng, index: number): QuizQuestion {
  const letter = PERSIAN_ALPHABET[randInt(rng, 0, PERSIAN_ALPHABET.length - 1)];
  const { options, answerIndex } = makeOptions(
    rng,
    letter.char,
    PERSIAN_ALPHABET.map((l) => l.char),
  );
  return {
    id: `first-letter-${index}`,
    skill: 'first-letter-of-word',
    prompt: `حرف اولِ کلمه «${letter.exampleWord}» کدام است؟`,
    promptKind: 'text',
    options,
    answerIndex,
    hint: `${letter.exampleWord} با حرف ${letter.char} شروع می‌شود`,
    speak: [`prompt-first-letter-${letter.id}`],
  };
}

function genMissingLetter(rng: Rng, index: number): QuizQuestion {
  const entry = READING_WORDS[randInt(rng, 0, READING_WORDS.length - 1)];
  const missingIdx = randInt(rng, 0, entry.word.length - 1);
  const correct = entry.word[missingIdx];
  const pool = PERSIAN_ALPHABET.map((l) => l.char);
  const { options, answerIndex } = makeOptions(rng, correct, pool);
  const display = `${entry.word.slice(0, missingIdx)}＿${entry.word.slice(missingIdx + 1)}`;
  return {
    id: `missing-letter-${index}`,
    skill: 'missing-letter',
    prompt: 'کدام حرف جای خالی این کلمه را پر می‌کند؟',
    promptKind: 'word',
    display,
    options,
    answerIndex,
    hint: entry.hint || undefined,
    speak: ['prompt-missing-letter'],
  };
}

const GENERATORS: Record<AlphabetSkill, (rng: Rng, index: number) => QuizQuestion> = {
  'letter-name': genLetterName,
  'find-letter': genFindLetter,
  'next-letter': genNextLetter,
  'first-letter-of-word': genFirstLetterOfWord,
  'missing-letter': genMissingLetter,
};

const SKILL_ROTATION: AlphabetSkill[] = [
  'letter-name',
  'find-letter',
  'first-letter-of-word',
  'missing-letter',
  'next-letter',
];

/** Generate a mixed alphabet quiz. Deterministic for a given seed. */
export function generateAlphabetQuiz(seed: number, count = 10): QuizQuestion[] {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => {
    const skill = SKILL_ROTATION[i % SKILL_ROTATION.length];
    return GENERATORS[skill](rng, i + 1);
  });
}
