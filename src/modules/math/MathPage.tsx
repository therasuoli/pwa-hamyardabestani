import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MATH_SKILLS_BY_GRADE, MATH_SKILL_LABELS, type MathSkill } from '../../core/generators/math-generators';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { toPersianDigits } from '../../utils/persian';
import type { Grade } from '../../types';

export function MathPage() {
  const { student, loading } = useActiveStudent();
  const [grade, setGrade] = useState<Grade>(student?.grade ?? 1);

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;

  const skills: MathSkill[] = MATH_SKILLS_BY_GRADE[grade];

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">ریاضی</h1>
      <p className="mt-1 text-slate-500">پایه‌ی کلاست را انتخاب کن، بعد یک مهارت را شروع کن — هر آزمون {toPersianDigits(10)} سؤال دارد.</p>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-sm font-bold text-slate-500">پایه:</span>
        {([1, 2, 3, 4, 5, 6] as Grade[]).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGrade(g)}
            className={`h-10 w-10 rounded-xl text-lg font-black transition ${
              grade === g ? 'bg-primary text-white shadow' : 'bg-white text-slate-500 border border-slate-200'
            }`}
          >
            {toPersianDigits(g)}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {skills.map((skill) => (
          <Link key={skill} to={`/math/quiz?skill=${skill}&grade=${grade}`}>
            <Card className="flex items-center justify-between transition hover:shadow-md">
              <span className="font-black text-slate-800">{MATH_SKILL_LABELS[skill]}</span>
              <Button variant="secondary" className="px-4 py-1.5 text-sm">
                شروع
              </Button>
            </Card>
          </Link>
        ))}
      </div>

      <Link to="/math/numbers" className="mt-5 block">
        <Card className="flex items-center gap-3 border-0 bg-indigo-50 shadow-card transition hover:shadow-md">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-100 text-3xl" aria-hidden="true">
            🔢
          </span>
          <span className="flex-1">
            <span className="block font-black text-slate-800">اعداد را بشناس</span>
            <span className="block text-sm text-slate-500">روی عدد بزن تا صدایش را بشنوی</span>
          </span>
          <span className="text-2xl text-slate-300" aria-hidden="true">‹</span>
        </Card>
      </Link>
    </div>
  );
}
