import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SchedulePage } from '../modules/schedule/SchedulePage';
import { AiQuizLauncher } from '../components/AiQuizLauncher';
import { useScheduleStore } from '../store/schedule-store';

/**
 * Smoke-render tests for the v1.0 «برنامه کلاسی» page and the shared AI
 * quiz launcher: the pages must mount, show the Shamsi date line, and the
 * parent controls must actually change the store (Thursday toggle, shift
 * mode, subject editing).
 */

/*
 * The launcher's quiz generation must NEVER depend on a live network in
 * unit tests: it used to reach the real text.pollinations.ai endpoint
 * through the unmocked fetch, and in CI the slow round-trip (>1s)
 * out-raced findByText's default 1000ms timeout — that was the red CI
 * run on 040a1fd. What this file actually pins, deterministically: the
 * AI layer failing → the honest error message shows and onReady never
 * fires. Every other ai-content export keeps its real implementation.
 */
vi.mock('../services/ai-content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/ai-content')>()),
  generateAiQuiz: vi.fn(async () => null),
}));

function renderSchedule() {
  return render(
    <MemoryRouter>
      <SchedulePage />
    </MemoryRouter>,
  );
}

const FA_PERSIAN_WEEKDAY = /^(شنبه|یکشنبه|دوشنبه|سه‌شنبه|چهارشنبه|پنجشنبه|جمعه)/;
const FA_MONTHS = '(فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند)';

beforeEach(() => {
  useScheduleStore.setState({
    shiftMode: 'morning',
    rotationAnchorDate: '2026-03-21',
    thursdayOn: false,
    days: [['فارسی', 'ریاضی', 'علوم'], ['فارسی', 'ریاضی'], [], [], [], [], []],
    alarmEnabled: false,
    alarmTime: '06:30',
    notifyEnabled: false,
    lastFiredKey: null,
  });
});

describe('SchedulePage', () => {
  it('mounts with the Shamsi date line and this-week view', () => {
    renderSchedule();
    expect(screen.getByText('برنامه کلاسی')).toBeInTheDocument();
    // «پنجشنبه ۲۸ آذر ۱۴۰۴» style line (whatever today is) — the weekday
    // name appears several times (date line + week list), take the first.
    const dateLine = screen.getAllByText(FA_PERSIAN_WEEKDAY)[0].textContent ?? '';
    expect(dateLine).toMatch(new RegExp(`${FA_MONTHS} [۰-۹]{4}$`));
    expect(screen.getByText('این هفته')).toBeInTheDocument();
    for (const day of ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه']) {
      expect(screen.getAllByText(day).length).toBeGreaterThan(0);
    }
  });

  it('parent settings change the shift mode in the store', () => {
    renderSchedule();
    fireEvent.click(screen.getByRole('button', { name: 'تنظیمات والدین' }));
    fireEvent.click(screen.getByRole('button', { name: 'چرخشی هفتگی' }));
    expect(useScheduleStore.getState().shiftMode).toBe('rotating');
    expect(screen.getByText(/چرخشی: یک هفته صبح، هفته بعد عصر/)).toBeInTheDocument();
  });

  it('the Thursday toggle flips thursdayOn (holiday by default)', () => {
    renderSchedule();
    fireEvent.click(screen.getByRole('button', { name: 'تنظیمات والدین' }));
    const toggle = screen.getByRole('switch', { name: /کلاس پنجشنبه/ });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(useScheduleStore.getState().thursdayOn).toBe(true);
    expect(screen.getByRole('switch', { name: /کلاس پنجشنبه/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('editing a day\u2019s subjects commits on blur', () => {
    renderSchedule();
    fireEvent.click(screen.getByRole('button', { name: 'تنظیمات والدین' }));
    const input = screen.getByLabelText('درس‌های یکشنبه');
    fireEvent.change(input, { target: { value: 'فارسی، ریاضی، ورزش' } });
    fireEvent.blur(input);
    expect(useScheduleStore.getState().days[1]).toEqual(['فارسی', 'ریاضی', 'ورزش']);
  });

  it('shows the alarm time input bound to the store', () => {
    renderSchedule();
    fireEvent.click(screen.getByRole('button', { name: 'تنظیمات والدین' }));
    const time = screen.getByLabelText('ساعت زنگ روزانه') as HTMLInputElement;
    expect(time.value).toBe('06:30');
    fireEvent.change(time, { target: { value: '07:15' } });
    expect(useScheduleStore.getState().alarmTime).toBe('07:15');
  });
});

describe('AiQuizLauncher', () => {
  it('renders difficulty chips and the offline-honest generate button', async () => {
    let onReadyQuestions: unknown = null;
    render(
      <MemoryRouter>
        <AiQuizLauncher
          module="math"
          grade={2}
          onReady={(qs) => {
            onReadyQuestions = qs;
          }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('تمرین تازه با دانشیار هوشمند')).toBeInTheDocument();
    for (const label of ['آسان', 'متوسط', 'سخت']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    // generateAiQuiz is mocked to fail (no live network in unit tests)
    // → clicking gives the honest error message and never calls onReady.
    fireEvent.click(screen.getByRole('button', { name: 'ساختن سؤال‌های تازه' }));
    expect(await screen.findByText(/دانشیار این‌بار نتوانست سؤال بسازد/)).toBeInTheDocument();
    expect(onReadyQuestions).toBeNull();
  });

  it('switching difficulty marks the chip as pressed', () => {
    render(
      <MemoryRouter>
        <AiQuizLauncher module="reading" grade={1} onReady={() => undefined} />
      </MemoryRouter>,
    );
    const hard = screen.getByRole('button', { name: 'سخت' });
    expect(hard).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(hard);
    expect(hard).toHaveAttribute('aria-pressed', 'true');
  });
});
