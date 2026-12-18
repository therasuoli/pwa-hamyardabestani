import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { generateAlphabetQuiz } from '../../core/generators/alphabet-generators';
import { QuizRunner } from '../../components/QuizRunner';
import { AiQuizLauncher } from '../../components/AiQuizLauncher';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import type { QuizQuestion } from '../../types';

export function AlphabetQuizPage() {
  const navigate = useNavigate();
  const { student, loading } = useActiveStudent();
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [aiQuestions, setAiQuestions] = useState<QuizQuestion[] | null>(null);
  const [aiRun, setAiRun] = useState(0);
  const bundledQuestions = useMemo(() => generateAlphabetQuiz(seed), [seed]);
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
        title={aiQuestions ? 'آزمون الفبا — دانشیار هوشمند' : 'آزمون الفبا'}
        questions={questions}
        studentId={student.id}
        module="alphabet"
        onExit={() => {
          setAiQuestions(null);
          navigate('/alphabet');
        }}
        onRestart={() => {
          if (aiQuestions) setAiRun((r) => r + 1);
          else setSeed(Math.floor(Math.random() * 1_000_000_000));
        }}
      />
      {!aiQuestions && (
        <AiQuizLauncher
          module="alphabet"
          grade={student.grade}
          onReady={(qs) => {
            setAiQuestions(qs);
            setAiRun((r) => r + 1);
          }}
        />
      )}
    </div>
  );
}
