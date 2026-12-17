import type { QuizQuestion } from '../../types';
import { mulberry32, shuffle, randInt, type Rng } from '../../utils/random';
import { COLORS, SHAPES, colorById, shapeById } from '../../content/colors-shapes';

export type ColorsSkill = 'find-color' | 'find-shape' | 'shape-color-match';

export const COLORS_SKILL_LABELS: Record<string, string> = {
  'find-color': 'پیدا کردن رنگ',
  'find-shape': 'شناخت شکل‌ها',
  'shape-color-match': 'ترکیب شکل و رنگ',
};

function textOptions(rng: Rng, correct: string, pool: readonly string[]): { options: string[]; answerIndex: number } {
  const distractors = shuffle(rng, pool.filter((p) => p !== correct)).slice(0, 3);
  const options = shuffle(rng, [correct, ...distractors]);
  return { options, answerIndex: options.indexOf(correct) };
}

/** «روی رنگِ قرمز بزن» — four plain color swatches, tap the named color. */
function genFindColor(rng: Rng, index: number): QuizQuestion {
  const color = COLORS[randInt(rng, 0, COLORS.length - 1)];
  const ids = textOptions(rng, color.id, COLORS.map((c) => c.id));
  return {
    id: `find-color-${index}`,
    skill: 'find-color',
    prompt: `روی رنگِ ${color.name} بزن`,
    promptKind: 'text',
    optionKind: 'color',
    optionMedia: ids.options.map((id) => colorById(id)?.hex ?? '#ffffff'),
    options: ids.options,
    answerIndex: ids.answerIndex,
    speak: [`prompt-tap-color-${color.id}`],
  };
}

/** «شکلِ ستاره را پیدا کن» — four neutral shapes, tap the named shape. */
function genFindShape(rng: Rng, index: number): QuizQuestion {
  const shape = SHAPES[randInt(rng, 0, SHAPES.length - 1)];
  const ids = textOptions(rng, shape.id, SHAPES.map((s) => s.id));
  return {
    id: `find-shape-${index}`,
    skill: 'find-shape',
    prompt: `شکلِ ${shape.name} را پیدا کن`,
    promptKind: 'text',
    optionKind: 'shape',
    optionMedia: ids.options,
    options: ids.options,
    answerIndex: ids.answerIndex,
    speak: [`prompt-find-shape-${shape.id}`],
  };
}

/** «کدام شکل، رنگِ قرمز دارد؟» — four colored shapes, exactly one matches. */
function genShapeColorMatch(rng: Rng, index: number): QuizQuestion {
  const targetColor = COLORS[randInt(rng, 0, COLORS.length - 1)];
  const correctShape = SHAPES[randInt(rng, 0, SHAPES.length - 1)];

  // Distractor pairs: shapes with any color other than the target.
  const otherColors = COLORS.filter((c) => c.id !== targetColor.id);
  const usedShapes = new Set<string>([correctShape.id]);
  const media: string[] = [];
  while (media.length < 3) {
    const shape = SHAPES[randInt(rng, 0, SHAPES.length - 1)];
    const color = otherColors[randInt(rng, 0, otherColors.length - 1)];
    if (usedShapes.has(shape.id)) continue; // keep shapes distinct for clarity
    usedShapes.add(shape.id);
    media.push(`${shape.id}:${color.hex}`);
  }

  const correctMedia = `${correctShape.id}:${targetColor.hex}`;
  const allMedia = shuffle(rng, [correctMedia, ...media]);
  const options = allMedia.map((m) => m.split(':')[0]);
  return {
    id: `shape-color-${index}`,
    skill: 'shape-color-match',
    prompt: `کدام شکل، رنگِ ${targetColor.name} دارد؟`,
    promptKind: 'text',
    optionKind: 'shape-color',
    optionMedia: allMedia,
    options,
    answerIndex: allMedia.indexOf(correctMedia),
    speak: ['prompt-which-shape-color', `color-${targetColor.id}`],
  };
}

const GENERATORS: Record<ColorsSkill, (rng: Rng, index: number) => QuizQuestion> = {
  'find-color': genFindColor,
  'find-shape': genFindShape,
  'shape-color-match': genShapeColorMatch,
};

const SKILL_ROTATION: ColorsSkill[] = [
  'find-color',
  'find-shape',
  'shape-color-match',
  'find-color',
  'find-shape',
];

/** Generate a mixed colors & shapes quiz. Deterministic for a given seed. */
export function generateColorsQuiz(seed: number, count = 10): QuizQuestion[] {
  const rng = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => {
    const skill = SKILL_ROTATION[i % SKILL_ROTATION.length];
    return GENERATORS[skill](rng, i + 1);
  });
}
