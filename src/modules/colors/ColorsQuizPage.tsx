import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { generateColorsQuiz } from '../../core/generators/colors-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export function ColorsQuizPage() {
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const questions = useMemo(() => generateColorsQuiz(seed), [seed]);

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
      title="آزمون رنگ‌ها و شکل‌ها"
      questions={questions}
      studentId={student.id}
      module="colors"
      onExit={() => navigate('/colors')}
      onRestart={() => setSeed(Math.floor(Math.random() * 1_000_000_000))}
    />
  );
}
