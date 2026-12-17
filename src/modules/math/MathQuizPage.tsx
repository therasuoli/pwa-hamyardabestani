import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  MATH_SKILLS_BY_GRADE,
  generateMathQuiz,
  type MathSkill,
} from '../../core/generators/math-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import type { Grade } from '../../types';

export function MathQuizPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();
  const gradeParam = Number(params.get('grade')) as Grade;
  const grade: Grade = [1, 2, 3, 4, 5, 6].includes(gradeParam) ? gradeParam : (student?.grade ?? 1);
  const skillParam = params.get('skill') as MathSkill | null;
  const skill: MathSkill =
    skillParam && MATH_SKILLS_BY_GRADE[grade].includes(skillParam) ? skillParam : 'addition';

  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const questions = useMemo(() => generateMathQuiz(seed, grade, skill), [seed, grade, skill]);

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  if (!student?.id) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای انجام آزمون اول پروفایل انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  return (
    <QuizRunner
      key={seed}
      title="آزمون ریاضی"
      questions={questions}
      studentId={student.id}
      module="math"
      onExit={() => navigate('/math')}
      onRestart={() => setSeed(Math.floor(Math.random() * 1_000_000_000))}
    />
  );
}
