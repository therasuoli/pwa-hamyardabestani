import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HashRouter } from 'react-router-dom';
import { QuizRunner } from '../components/QuizRunner';
import { addStudent, wipeAllData } from '../services/db';
import { generateMathQuiz } from '../core/generators/math-generators';
import { useAppStore } from '../store/app-store';
import App from '../App';

beforeEach(async () => {
  await wipeAllData();
  useAppStore.getState().setActiveStudent(null);
});

afterEach(() => {
  cleanup();
});

describe('QuizRunner', () => {
  it('advances on a correct answer and shows the final summary', async () => {
    const student = await addStudent({ name: 'آرش', grade: 1 });
    const questions = generateMathQuiz(1234, 1, 'addition', 3);

    render(
      <HashRouter>
        <QuizRunner
          title="آزمون تست"
          questions={questions}
          studentId={student.id!}
          module="math"
          onExit={() => {}}
          onRestart={() => {}}
        />
      </HashRouter>,
    );

    expect(screen.getByText('۱ از ۳')).toBeInTheDocument();

    // answer all questions correctly
    for (let i = 0; i < 3; i++) {
      const q = questions[i];
      const correct = q.options[q.answerIndex];
      await userEvent.click(await screen.findByRole('button', { name: correct }));
      // wait for auto-advance / finish
      await waitFor(
        () => {
          if (i < 2) expect(screen.getByText(`${toFa(i + 2)} از ۳`)).toBeInTheDocument();
          else expect(screen.getByText('آفرین!')).toBeInTheDocument();
        },
        { timeout: 3000 },
      );
    }

    // full score => 3 bonus stars
    expect(screen.getByText('۳ ستاره جایزه گرفتی')).toBeInTheDocument();
    // stars were persisted
    const { db } = await import('../services/db');
    const stored = await db.students.get(student.id!);
    expect(stored!.stars).toBe(3 + 3); // 3 question stars + 3 bonus
  }, 20000);

  it('lets the student retry after a wrong answer', async () => {
    const student = await addStudent({ name: 'پریا', grade: 2 });
    const questions = generateMathQuiz(99, 1, 'addition', 1);
    const q = questions[0];
    const wrongOption = q.options.find((_, i) => i !== q.answerIndex)!;
    const correctOption = q.options[q.answerIndex];

    render(
      <HashRouter>
        <QuizRunner
          title="آزمون تست"
          questions={questions}
          studentId={student.id!}
          module="math"
          onExit={() => {}}
          onRestart={() => {}}
        />
      </HashRouter>,
    );

    await userEvent.click(await screen.findByRole('button', { name: wrongOption }));
    await waitFor(() => expect(screen.getByText('اشتباه بود، دوباره تلاش کن!')).toBeInTheDocument(), {
      timeout: 3000,
    });

    // wait until the shake window (700ms) ends and buttons are re-enabled
    await waitFor(() => expect(screen.getByRole('button', { name: correctOption })).toBeEnabled(), {
      timeout: 3000,
    });
    await userEvent.click(screen.getByRole('button', { name: correctOption }));
    await waitFor(() => expect(screen.getByText('آفرین!')).toBeInTheDocument(), { timeout: 3000 });

    // not first-try => no bonus stars and no star for the question
    expect(screen.getByText('دفعه بعد بهتر می‌شود')).toBeInTheDocument();
    const { db } = await import('../services/db');
    expect((await db.students.get(student.id!))!.stars).toBe(0);
  }, 20000);
});

function toFa(n: number): string {
  const digits = '۰۱۲۳۴۵۶۷۸۹';
  return String(n).replace(/\d/g, (d) => digits[Number(d)]);
}

describe('App smoke test', () => {
  it('renders the home page and asks for a profile when none exists', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('مدیریت پروفایل‌ها')).toBeInTheDocument(), {
      timeout: 3000,
    });
  }, 10000);
});
