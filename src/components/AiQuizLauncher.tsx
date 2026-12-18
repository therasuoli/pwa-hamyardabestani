import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  generateAiQuiz,
  DIFFICULTY_LABELS,
  type AiDifficulty,
  type AiQuizModule,
  type AiSubjectContext,
} from '../services/ai-content';
import { isOnline } from '../services/puter';
import { sfxTap } from '../services/audio';
import { useActiveStudent } from '../hooks/useActiveStudent';
import { AiBadge } from './ui/TabIcon';
import type { Grade, QuizQuestion } from '../types';

interface AiQuizLauncherProps {
  /** The section the questions are for (drives the model prompt). */
  module: AiQuizModule;
  /** Fallback grade when no student profile is active. */
  grade: Grade;
  /** Called with the validated AI questions; replaces the bundled quiz. */
  onReady: (questions: QuizQuestion[]) => void;
  /** Number of questions to request (default 6). */
  count?: number;
}

const DIFFICULTIES: AiDifficulty[] = ['easy', 'medium', 'hard'];

/** Narrow validation of the router-state subject context (never trusted). */
function subjectFromState(state: unknown): AiSubjectContext | null {
  if (state === null || typeof state !== 'object') return null;
  const s = state as { aiSubject?: unknown };
  const v = s.aiSubject;
  if (v === null || typeof v !== 'object') return null;
  const ctx = v as { subjectName?: unknown; bookTitle?: unknown; topics?: unknown };
  if (typeof ctx.subjectName !== 'string' || ctx.subjectName.length === 0) return null;
  if (typeof ctx.bookTitle !== 'string' || ctx.bookTitle.length === 0) return null;
  if (!Array.isArray(ctx.topics) || ctx.topics.length === 0) return null;
  const topics = ctx.topics.filter((t): t is string => typeof t === 'string' && t.length > 0);
  if (topics.length === 0) return null;
  return { subjectName: ctx.subjectName, bookTitle: ctx.bookTitle, topics };
}

/**
 * The shared «تمرین تازه با دانشیار هوشمند» launcher shown on every quiz
 * landing page: a difficulty selector (آسان / متوسط / سخت) and one
 * generate button. Real behavior only — the button disables itself
 * offline, shows honest progress, and on failure keeps the bundled quiz
 * with a clear message.
 *
 * When the quiz was entered from the دروس page (router state), questions
 * are generated FROM the child's official textbook and grade topics —
 * the way a teacher assigns practice from the class book.
 */
export function AiQuizLauncher({ module, grade, onReady, count = 6 }: AiQuizLauncherProps) {
  const { student } = useActiveStudent();
  const location = useLocation();
  const subject = subjectFromState(location.state);
  const [difficulty, setDifficulty] = useState<AiDifficulty>('medium');
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const online = isOnline();
  const activeGrade = student?.grade ?? grade;

  async function handleGenerate(): Promise<void> {
    if (status === 'loading') return;
    sfxTap();
    setStatus('loading');
    const questions = await generateAiQuiz(module, activeGrade, difficulty, count, subject ?? undefined);
    if (questions) {
      setStatus('idle');
      onReady(questions);
    } else {
      setStatus('error');
    }
  }

  return (
    <div className="mt-4 rounded-3xl bg-gradient-to-l from-violet-600 via-primary to-indigo-500 p-4 text-white shadow-toy">
      <div className="flex items-center gap-2">
        <AiBadge className="h-6 w-6" textClass="text-[10px]" />
        <p className="font-black">تمرین تازه با دانشیار هوشمند</p>
      </div>
      {subject ? (
        <p className="mt-1 text-sm text-white/85">
          سؤال‌ها از کتاب «{subject.bookTitle}» (درس {subject.subjectName}) ساخته می‌شود — مثل تمرین معلم.
        </p>
      ) : (
        <p className="mt-1 text-sm text-white/85">
          سطح سختی را انتخاب کن؛ دانشیار سؤال‌های تازه می‌سازد (اینترنت لازم است).
        </p>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => {
              sfxTap();
              setDifficulty(d);
            }}
            aria-pressed={difficulty === d}
            className={`rounded-2xl px-2 py-2 text-sm font-black transition ${
              difficulty === d ? 'bg-white text-primary shadow' : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            {DIFFICULTY_LABELS[d]}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void handleGenerate()}
        disabled={status === 'loading' || !online}
        className="mt-3 w-full rounded-2xl bg-white px-4 py-3 font-black text-primary shadow transition active:scale-[0.98] disabled:opacity-60"
      >
        {status === 'loading' ? 'دانشیار دارد سؤال می‌سازد…' : 'ساختن سؤال‌های تازه'}
      </button>

      {!online && <p className="mt-2 text-xs font-bold text-white/80">برای این بخش اینترنت لازم است — آزمون اصلی بدون اینترنت هم کار می‌کند.</p>}
      {status === 'error' && (
        <p className="mt-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-accent">
          دانشیار این‌بار نتوانست سؤال بسازد. اینترنت را بررسی کن و دوباره امتحان کن.
        </p>
      )}
    </div>
  );
}
