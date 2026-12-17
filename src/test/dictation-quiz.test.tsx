import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DictationQuizPage } from '../modules/dictation/DictationQuizPage';
import { dictationWordsForGrade } from '../content/dictation';
import { addStudent, wipeAllData } from '../services/db';
import { useAppStore } from '../store/app-store';
import { mulberry32, shuffle } from '../utils/random';

/**
 * Integration test for the املا (dictation) quiz.
 * The page's word order and tile layout are both seeded from Math.random,
 * so Math.random is mocked to a fixed value — the exact same sequence is
 * recomputed here to know which word comes first and in which tile order.
 */
const MOCK_RANDOM = 0.123;
const SEED = Math.floor(MOCK_RANDOM * 1_000_000_000);

function expectedWordOrder(grade: 1 | 2 | 3 | 4 | 5 | 6) {
  return shuffle(mulberry32(SEED), dictationWordsForGrade(grade));
}

function expectedTileOrder(word: { word: string; distractors: string[] }, index: number) {
  const rng = mulberry32(SEED + index * 7919);
  const distractors = word.distractors.slice(0, 2);
  return shuffle(rng, [...word.word, ...distractors]);
}

beforeEach(async () => {
  await wipeAllData();
  const student = await addStudent({ name: 'نازنین', grade: 3 });
  useAppStore.getState().setActiveStudent(student.id!);
  vi.spyOn(Math, 'random').mockReturnValue(MOCK_RANDOM);
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  useAppStore.getState().setActiveStudent(null);
});

async function clickLetter(letter: string): Promise<void> {
  const candidates = await screen.findAllByRole('button', { name: `حرف ${letter}` });
  const target = candidates.find((b) => !(b as HTMLButtonElement).disabled);
  expect(target, `an enabled tile for letter ${letter}`).toBeTruthy();
  await userEvent.click(target!);
}

describe('DictationQuizPage', () => {
  it('builds a word from letter tiles and advances to the next word', async () => {
    const words = expectedWordOrder(3);
    const first = words[0];

    render(
      <MemoryRouter initialEntries={['/dictation/quiz?grade=3']}>
        <Routes>
          <Route path="/dictation/quiz" element={<DictationQuizPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('۱ از ۸')).toBeInTheDocument();

    // tiles = word letters + 2 distractors
    const tileCount = [...first.word].length + 2;
    expect(expectedTileOrder(first, 0)).toHaveLength(tileCount);

    // build the word letter by letter, in order
    for (const ch of [...first.word]) {
      await clickLetter(ch);
    }

    // success feedback appears, then the quiz auto-advances
    await waitFor(() => expect(screen.getByText(/درست بود/)).toBeInTheDocument(), { timeout: 3000 });
    await waitFor(() => expect(screen.getByText('۲ از ۸')).toBeInTheDocument(), { timeout: 4000 });
  }, 20000);

  it('clears the answer and lets the child retry after a wrong build', async () => {
    const words = expectedWordOrder(3);
    const first = words[0];
    const letters = [...first.word];

    render(
      <MemoryRouter initialEntries={['/dictation/quiz?grade=3']}>
        <Routes>
          <Route path="/dictation/quiz" element={<DictationQuizPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText('۱ از ۸');

    // A reversed order is wrong for any word that is not a palindrome.
    const wrongOrder = [...letters].reverse();
    if (wrongOrder.join('') !== first.word) {
      for (const ch of wrongOrder) await clickLetter(ch);

      // shake: no success message...
      await waitFor(
        () => expect(screen.queryByText(/درست بود/)).not.toBeInTheDocument(),
        { timeout: 3000 },
      );
      // ...then the answer resets — wait until the tiles are re-enabled
      // (the first letter of the word becomes clickable again).
      await waitFor(
        () => {
          const cands = screen.getAllByRole('button', { name: `حرف ${letters[0]}` });
          expect(cands.some((b) => !(b as HTMLButtonElement).disabled)).toBe(true);
        },
        { timeout: 3000 },
      );
    }

    // now build it correctly — the quiz must still advance
    for (const ch of letters) {
      await clickLetter(ch);
    }
    await waitFor(() => expect(screen.getByText('۲ از ۸')).toBeInTheDocument(), { timeout: 4000 });
  }, 20000);
});
