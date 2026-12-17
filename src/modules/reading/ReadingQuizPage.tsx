import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { generateReadingQuiz } from '../../core/generators/reading-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export function ReadingQuizPage() {
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const questions = useMemo(() => generateReadingQuiz(seed), [seed]);

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  if (!student?.id) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای انجام تمرین اول پروفایل انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  return (
    <QuizRunner
      key={seed}
      title="خواندن: حرف گم‌شده"
      questions={questions}
      studentId={student.id}
      module="reading"
      onExit={() => navigate('/reading')}
      onRestart={() => setSeed(Math.floor(Math.random() * 1_000_000_000))}
    />
  );
}
