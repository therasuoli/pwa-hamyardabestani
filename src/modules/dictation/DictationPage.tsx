import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GRADE_LABELS, dictationWordsForGrade } from '../../content/dictation';
import { generateDictationWords, saveAiDictation, playDictationWord, DIFFICULTY_LABELS, type AiDifficulty } from '../../services/ai-content';
import { isOnline } from '../../services/puter';
import { sfxTap } from '../../services/audio';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { toPersianDigits } from '../../utils/persian';
import { SpeakerIcon } from '../../components/QuizRunner';
import type { Grade } from '../../types';

const GRADES: Grade[] = [1, 2, 3, 4, 5, 6];
const DIFFICULTIES: AiDifficulty[] = ['easy', 'medium', 'hard'];

export function DictationPage() {
  const { student, loading } = useActiveStudent();
  const navigate = useNavigate();
  const [grade, setGrade] = useState<Grade>(student?.grade ?? 1);
  const [difficulty, setDifficulty] = useState<AiDifficulty>('medium');
  const [aiState, setAiState] = useState<'idle' | 'loading' | 'error'>('idle');
  const words = dictationWordsForGrade(grade);
  const online = isOnline();

  async function startAiDictation() {
    if (aiState === 'loading') return;
    sfxTap();
    setAiState('loading');
    const aiWords = await generateDictationWords(grade, 8, difficulty);
    if (aiWords) {
      saveAiDictation(aiWords);
      navigate(`/dictation/quiz?grade=${grade}&ai=1`);
      setAiState('idle');
    } else {
      setAiState('error');
    }
  }

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">املا</h1>
      <p className="mt-1 text-slate-500">
        کلمه را با دقت گوش کن، بعد حرف‌به‌حرف بساز — مثل دیکته گرفتن، ولی با کاشی‌های حرف.
      </p>

      <div className="mt-3 flex items-center gap-2">
        <span className="text-sm font-bold text-slate-500">پایه:</span>
        {GRADES.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => {
              sfxTap();
              setGrade(g);
            }}
            className={`h-10 w-10 rounded-xl text-lg font-black transition ${
              grade === g ? 'bg-primary text-white shadow' : 'bg-white text-slate-500 border border-slate-200'
            }`}
          >
            {toPersianDigits(g)}
          </button>
        ))}
        <span className="mr-auto text-xs font-bold text-slate-400">{GRADE_LABELS[grade]}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {words.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => void playDictationWord(w)}
            aria-label={`شنیدن کلمه ${w.word}`}
            className="flex flex-col items-center rounded-2xl border border-slate-100 bg-white py-3 shadow-sm transition hover:border-primary-light active:scale-95"
          >
            <span className="text-2xl font-black text-slate-800">{w.word}</span>
            <span className="mt-1 flex items-center gap-1 text-[11px] font-bold text-primary">
              <SpeakerIcon className="h-4 w-4" />
              گوش کن
            </span>
          </button>
        ))}
      </div>

      {/* AI-fresh practice — optional online layer, bundled quiz stays untouched */}
      <div className="mt-4 rounded-3xl bg-gradient-to-l from-violet-600 via-primary to-indigo-500 p-4 text-white shadow-toy">
        <div className="flex items-center gap-2">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-2xl" aria-hidden="true">
            ✨
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-black">تمرین تازه با دانشیار هوشمند</p>
            <p className="text-sm text-white/85">سطح سختی کلمه‌ها را انتخاب کن (اینترنت لازم است)</p>
          </div>
        </div>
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
          onClick={() => void startAiDictation()}
          disabled={aiState === 'loading' || !online}
          className="mt-3 w-full rounded-2xl bg-white px-4 py-3 font-black text-primary shadow transition active:scale-[0.98] disabled:opacity-60"
        >
          {aiState === 'loading'
            ? 'دانشیار دارد کلمه‌ها را می‌سازد…'
            : !online
              ? 'برای این بخش اینترنت لازم است'
              : `کلمه‌های ${DIFFICULTY_LABELS[difficulty]} برای پایه ${GRADE_LABELS[grade]} بساز`}
        </button>
        {aiState === 'error' && (
          <p className="mt-2 rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-accent">
            دانشیار این‌بار کلمه‌ها را نساخت. اینترنت را بررسی کن و دوباره امتحان کن — آزمون اصلی بدون اینترنت هم هست.
          </p>
        )}
      </div>

      <Link to={`/dictation/quiz?grade=${grade}`} className="mt-5 block">
        <Card className="flex items-center gap-3 border-0 bg-teal-50 shadow-card transition hover:shadow-md">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-100 text-3xl" aria-hidden="true">
            📝
          </span>
          <span className="flex-1">
            <span className="block font-black text-slate-800">آزمون املا را شروع کن</span>
            <span className="block text-sm text-slate-500">
              {toPersianDigits(words.length)} کلمه برای پایه {GRADE_LABELS[grade]} — گوش کن و بساز
            </span>
          </span>
          <span className="text-2xl text-slate-300" aria-hidden="true">‹</span>
        </Card>
      </Link>

      <Card className="mt-4 bg-primary-soft">
        <p className="text-sm font-bold text-primary">
          اول با دقت گوش بده، بعد کاشی‌های حرف را به‌ترتیب بزن. حرف‌های اضافه هم هست — حواست باشد فقط حرف‌های درست را برداری!
        </p>
      </Card>
    </div>
  );
}
