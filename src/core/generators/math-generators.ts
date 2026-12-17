import type { QuizQuestion } from '../../types';
import { mulberry32, randInt, shuffle, type Rng } from '../../utils/random';
import { numberAudioIds } from '../../utils/number-audio';
import { toPersianDigits } from '../../utils/persian';

export type MathSkill = 'counting' | 'addition' | 'subtraction' | 'multiplication' | 'comparison';

export const MATH_SKILLS_BY_GRADE: Record<1 | 2 | 3, MathSkill[]> = {
  1: ['counting', 'addition', 'subtraction'],
  2: ['addition', 'subtraction', 'comparison'],
  3: ['addition', 'subtraction', 'multiplication', 'comparison'],
};

export const MATH_SKILL_LABELS: Record<MathSkill, string> = {
  counting: 'شمارش',
  addition: 'جمع',
  subtraction: 'تفریق',
  multiplication: 'ضرب',
  comparison: 'مقایسه',
};

function numericOptions(rng: Rng, answer: number, spread: number[], count = 4): string[] {
  const opts = new Set<number>([answer]);
  const candidates = shuffle(
    rng,
    spread.flatMap((d) => [answer + d, answer - d]).filter((c) => c >= 0 && c !== answer),
  );
  for (const c of candidates) {
    if (opts.size >= count) break;
    opts.add(c);
  }
  let bump = 1;
  while (opts.size < count) {
    opts.add(answer + bump);
    bump++;
  }
  return shuffle(rng, [...opts]).map(toPersianDigits);
}

export interface MathQuestionInit {
  id: string;
  skill: MathSkill;
  prompt: string;
  promptKind: QuizQuestion['promptKind'];
  display?: string;
  dotsCount?: number;
  options: string[];
  answer: string | number;
  hint?: string;
  /** Audio-id sequence spoken for the question (bundled MP3s). */
  speak?: string[];
}

function buildQuestion(init: MathQuestionInit): QuizQuestion {
  const answer = typeof init.answer === 'number' ? toPersianDigits(init.answer) : init.answer;
  const answerIndex = init.options.indexOf(answer);
  if (answerIndex < 0) throw new Error(`math generator: answer "${answer}" missing from options`);
  return {
    id: init.id,
    skill: init.skill,
    prompt: init.prompt,
    promptKind: init.promptKind,
    display: init.display,
    dotsCount: init.dotsCount,
    options: init.options,
    answerIndex,
    hint: init.hint,
    speak: init.speak,
  };
}

function genCounting(rng: Rng, grade: 1 | 2 | 3, index: number): QuizQuestion {
  const max = grade === 1 ? 10 : grade === 2 ? 20 : 30;
  const n = randInt(rng, 3, max);
  return buildQuestion({
    id: `counting-${index}`,
    skill: 'counting',
    prompt: 'چند نقطه می‌بینی؟',
    promptKind: 'dots',
    dotsCount: n,
    options: numericOptions(rng, n, [1, 2, 3]),
    answer: n,
    speak: ['prompt-count-dots'],
  });
}

function genAddition(rng: Rng, grade: 1 | 2 | 3, index: number): QuizQuestion {
  let a: number;
  let b: number;
  if (grade === 1) {
    a = randInt(rng, 1, 5);
    b = randInt(rng, 1, Math.min(5, 10 - a));
  } else if (grade === 2) {
    a = randInt(rng, 10, 60);
    b = randInt(rng, 1, 100 - a);
  } else {
    a = randInt(rng, 10, 99);
    b = randInt(rng, 10, 199 - a);
  }
  const sum = a + b;
  return buildQuestion({
    id: `addition-${index}`,
    skill: 'addition',
    prompt: 'حاصل جمع را انتخاب کن',
    promptKind: 'expression',
    display: `${toPersianDigits(a)} + ${toPersianDigits(b)} = ؟`,
    options: numericOptions(rng, sum, [1, 2, 10]),
    answer: sum,
    speak: [...numberAudioIds(a), 'op-plus', ...numberAudioIds(b), 'op-equals', 'q-howmuch'],
  });
}

function genSubtraction(rng: Rng, grade: 1 | 2 | 3, index: number): QuizQuestion {
  let a: number;
  let b: number;
  if (grade === 1) {
    a = randInt(rng, 3, 10);
    b = randInt(rng, 1, a - 1);
  } else if (grade === 2) {
    a = randInt(rng, 20, 99);
    b = randInt(rng, 1, a - 1);
  } else {
    a = randInt(rng, 100, 999);
    b = randInt(rng, 10, a - 1);
  }
  const diff = a - b;
  return buildQuestion({
    id: `subtraction-${index}`,
    skill: 'subtraction',
    prompt: 'حاصل تفریق را انتخاب کن',
    promptKind: 'expression',
    display: `${toPersianDigits(a)} − ${toPersianDigits(b)} = ؟`,
    options: numericOptions(rng, diff, [1, 2, 10]),
    answer: diff,
    speak: [...numberAudioIds(a), 'op-minus', ...numberAudioIds(b), 'op-equals', 'q-howmuch'],
  });
}

function genMultiplication(rng: Rng, grade: 1 | 2 | 3, index: number): QuizQuestion {
  const a = randInt(rng, 2, 9);
  const b = randInt(rng, 2, 9);
  const product = a * b;
  return buildQuestion({
    id: `multiplication-${index}`,
    skill: 'multiplication',
    prompt: 'حاصل ضرب را انتخاب کن',
    promptKind: 'expression',
    display: `${toPersianDigits(a)} × ${toPersianDigits(b)} = ؟`,
    options: numericOptions(rng, product, [a, b, 2]),
    answer: product,
    speak: [...numberAudioIds(a), 'op-times', ...numberAudioIds(b), 'op-equals', 'q-howmuch'],
  });
}

function genComparison(rng: Rng, grade: 1 | 2 | 3, index: number): QuizQuestion {
  const max = grade === 1 ? 20 : grade === 2 ? 100 : 1000;
  let a = randInt(rng, 1, max);
  let b = randInt(rng, 1, max);
  while (a === b) {
    b = randInt(rng, 1, max);
  }
  const bigger = Math.max(a, b);
  const options = shuffle(rng, [toPersianDigits(a), toPersianDigits(b)]);
  return buildQuestion({
    id: `comparison-${index}`,
    skill: 'comparison',
    prompt: 'کدام عدد بزرگ‌تر است؟',
    promptKind: 'text',
    display: `${toPersianDigits(a)} و ${toPersianDigits(b)}`,
    options,
    answer: bigger,
    hint: 'عددی که در خط اعداد جلوتر است، بزرگ‌تر است',
    speak: [...numberAudioIds(a), 'op-and', ...numberAudioIds(b), 'prompt-which-bigger'],
  });
}

const GENERATORS: Record<MathSkill, (rng: Rng, grade: 1 | 2 | 3, index: number) => QuizQuestion> = {
  counting: genCounting,
  addition: genAddition,
  subtraction: genSubtraction,
  multiplication: genMultiplication,
  comparison: genComparison,
};

/** Generate a deterministic math quiz for a grade and skill. */
export function generateMathQuiz(
  seed: number,
  grade: 1 | 2 | 3,
  skill: MathSkill,
  count = 10,
): QuizQuestion[] {
  const rng = mulberry32(seed);
  const gen = GENERATORS[skill];
  return Array.from({ length: count }, (_, i) => gen(rng, grade, i + 1));
}

export { numericOptions };
