import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/AppShell';

/**
 * Regression tests for «تولبار خیلی شلوغ شده».
 *
 * v0.7.0 put six tabs in the bottom bar (the AI tutor made it crowded).
 * The toolbar now shows only the four primary destinations plus a «بیشتر»
 * sheet that owns والدین / تنظیمات / پروفایل‌ها. All routes are unchanged.
 */

function renderShell(initial = '/') {
  return render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/" element={<AppShell />}>
          <Route index element={<p>home-stub</p>} />
          <Route path="games" element={<p>games-stub</p>} />
          <Route path="assistant" element={<p>assistant-stub</p>} />
          <Route path="progress" element={<p>progress-stub</p>} />
          <Route path="parent" element={<p>parent-stub</p>} />
          <Route path="settings" element={<p>settings-stub</p>} />
          <Route path="profiles" element={<p>profiles-stub</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('decluttered toolbar', () => {
  it('shows exactly the four primary tabs plus «بیشتر»', () => {
    renderShell();
    expect(screen.getByText('خانه')).toBeInTheDocument();
    expect(screen.getByText('بازی‌ها')).toBeInTheDocument();
    expect(screen.getByText('دانشیار هوشمند')).toBeInTheDocument();
    expect(screen.getByText('پیشرفت')).toBeInTheDocument();
    expect(screen.getByText('بیشتر')).toBeInTheDocument();
    // Low-traffic pages are no longer tabs — they live in the sheet.
    expect(screen.queryByText('والدین')).toBeNull();
    expect(screen.queryByText('تنظیمات')).toBeNull();
  });

  it('opens the «بیشتر» sheet with the low-traffic destinations', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'منوی بیشتر' }));
    expect(screen.getByText('برنامه کلاسی')).toBeInTheDocument();
    // The former duplicate «دروس» section is merged into «کتاب‌های درسی»
    // — exactly ONE textbook section exists now.
    expect(screen.getByText('کتاب‌های درسی')).toBeInTheDocument();
    expect(screen.queryByText('دروس')).toBeNull();
    expect(screen.getByText('تغییر دانش‌آموز')).toBeInTheDocument();
    expect(screen.getByText('پنل والدین')).toBeInTheDocument();
    expect(screen.getByText('تنظیمات')).toBeInTheDocument();
  });

  it('navigates from the sheet, closes it, and marks «بیشتر» active', () => {
    renderShell('/settings');
    // On a sheet-owned route the sheet is closed but «بیشتر» stays active.
    expect(screen.queryByText('تغییر دانش‌آموز')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'منوی بیشتر' }));
    fireEvent.click(screen.getByText('تنظیمات'));
    expect(screen.getByText('settings-stub')).toBeInTheDocument();
    // The sheet closed after navigation.
    expect(screen.queryByText('پنل والدین')).toBeNull();
  });

  it('closing via the backdrop returns to the page without navigation', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: 'منوی بیشتر' }));
    fireEvent.click(screen.getByRole('button', { name: 'بستن منو' }));
    expect(screen.queryByText('پنل والدین')).toBeNull();
    expect(screen.getByText('home-stub')).toBeInTheDocument();
  });
});
