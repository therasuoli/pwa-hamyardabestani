import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { generateMathQuiz, MATH_SKILLS_BY_GRADE, type MathSkill } from '../../core/generators/math-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { AiQuizLauncher } from '../../components/AiQuizLauncher';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import type { Grade, QuizQuestion } from '../../types';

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
  const [aiQuestions, setAiQuestions] = useState<QuizQuestion[] | null>(null);
  const [aiRun, setAiRun] = useState(0);
  const bundledQuestions = useMemo(() => generateMathQuiz(seed, grade, skill), [seed, grade, skill]);
  const questions = aiQuestions ?? bundledQuestions;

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
    <div>
      <QuizRunner
        key={aiQuestions ? `ai-${aiRun}` : `bundled-${seed}`}
        title={aiQuestions ? 'آزمون ریاضی — دانشیار هوشمند' : 'آزمون ریاضی'}
        questions={questions}
        studentId={student.id}
        module="math"
        onExit={() => {
          setAiQuestions(null);
          navigate('/math');
        }}
        onRestart={() => {
          if (aiQuestions) setAiRun((r) => r + 1);
          else setSeed(Math.floor(Math.random() * 1_000_000_000));
        }}
      />
      {!aiQuestions && (
        <AiQuizLauncher
          module="math"
          grade={grade}
          onReady={(qs) => {
            setAiQuestions(qs);
            setAiRun((r) => r + 1);
          }}
        />
      )}
    </div>
  );
}
