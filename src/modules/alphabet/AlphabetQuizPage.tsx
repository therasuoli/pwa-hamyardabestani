import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateAlphabetQuiz } from '../../core/generators/alphabet-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Link } from 'react-router-dom';

export function AlphabetQuizPage() {
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const questions = useMemo(() => generateAlphabetQuiz(seed), [seed]);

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
      title="آزمون الفبا"
      questions={questions}
      studentId={student.id}
      module="alphabet"
      onExit={() => navigate('/alphabet')}
      onRestart={() => setSeed(Math.floor(Math.random() * 1_000_000_000))}
    />
  );
}
