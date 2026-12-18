export type Grade = 1 | 2 | 3 | 4 | 5 | 6;

export type SkillId = string;

export type ModuleName = 'alphabet' | 'handwriting' | 'math' | 'reading' | 'games' | 'colors' | 'dictation';

export interface Student {
  id?: number;
  name: string;
  grade: Grade;
  avatarColor: string;
  /** SHA-256 hex of `${salt}:${pin}` — the plaintext PIN is never stored. */
  pinHash?: string;
  pinSalt?: string;
  stars: number;
  createdAt: string; // ISO date
}

export interface Attempt {
  id?: number;
  studentId: number;
  module: ModuleName;
  skill: SkillId;
  itemId: string;
  /** Whether the item was answered correctly on the first try. */
  correct: boolean;
  attemptsUsed: number;
  responseTimeMs: number;
  hintsUsed: number;
  createdAt: string;
}

export interface ProgressRecord {
  studentId: number;
  skill: SkillId;
  module: ModuleName;
  /** 0..100 */
  mastery: number;
  attempts: number;
  correctCount: number;
  lastPracticed: string;
  nextDue: string;
}

export interface AchievementRecord {
  studentId: number;
  achievementId: string;
  unlockedAt: string;
}

export interface StudentStats {
  totalAttempts: number;
  totalCorrect: number;
  stars: number;
  moduleAccuracy: Record<string, { attempts: number; correct: number }>;
  maxMastery: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  check: (stats: StudentStats) => boolean;
}

export type PromptKind = 'text' | 'letter' | 'dots' | 'expression' | 'word';

/**
 * How quiz options should be rendered:
 * - 'text' (default): the option string itself, as large text.
 * - 'color': optionMedia[i] is a hex swatch color.
 * - 'shape': optionMedia[i] is a shape id (neutral fill).
 * - 'shape-color': optionMedia[i] is "<shapeId>:<hex>".
 */
export type OptionKind = 'text' | 'color' | 'shape' | 'shape-color';

export interface QuizQuestion {
  id: string;
  skill: SkillId;
  prompt: string;
  promptKind: PromptKind;
  /** Main visual content of the question (letter glyph, expression, word…). */
  display?: string;
  /** Number of dots to render when promptKind is 'dots'. */
  dotsCount?: number;
  options: string[];
  answerIndex: number;
  /** Visual rendering mode of the options (default 'text'). */
  optionKind?: OptionKind;
  /** Per-option media (hex / shape id / "shapeId:hex") aligned with options. */
  optionMedia?: string[];
  hint?: string;
  /**
   * Audio-id sequence spoken for this question (bundled MP3s, see
   * services/audio). e.g. ['num-3', 'op-plus', 'num-4', 'op-equals'].
   */
  speak?: string[];
  /**
   * Plain Persian text spoken for this question through the unified AI
   * speaker — used by AI-generated questions that have no bundled clip
   * ids. Takes priority over `speak` when both are present.
   */
  speakText?: string;
}

export interface QuizSummary {
  total: number;
  firstTryCorrect: number;
  bonusStars: number;
}
