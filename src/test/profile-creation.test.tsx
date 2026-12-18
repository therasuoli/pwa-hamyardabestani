import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProfilesPage } from '../modules/profiles/ProfilesPage';
import { addStudent, db, wipeAllData } from '../services/db';
import { useAppStore } from '../store/app-store';

/**
 * Regression tests for «خطا در بخش ساخت پروفایل».
 *
 * The original handleCreate had try/finally with NO catch: when hashing or
 * IndexedDB failed, the button silently reset and the child saw nothing.
 * These tests pin down the fixed behavior:
 *  - happy path creates the profile (grade 6 included) and navigates home;
 *  - validation shows a Persian message;
 *  - storage failures surface a friendly Persian message instead of silence.
 */

vi.mock('../services/db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/db')>();
  return { ...actual, addStudent: vi.fn((input) => actual.addStudent(input)) };
});

function renderProfiles() {
  return render(
    <MemoryRouter initialEntries={['/profiles']}>
      <Routes>
        <Route path="/profiles" element={<ProfilesPage />} />
        <Route path="/" element={<p>home-stub</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillAndSubmit(name: string, grade: string) {
  // The form auto-opens when the database is empty; if it has not yet
  // (liveQuery race in slow environments), open it via the add button.
  const addBtn = screen.queryByRole('button', { name: 'افزودن دانش‌آموز' });
  if (addBtn) fireEvent.click(addBtn);
  fireEvent.change(await screen.findByLabelText('نام'), { target: { value: name } });
  fireEvent.change(await screen.findByLabelText('پایه'), { target: { value: grade } });
  fireEvent.click(screen.getByRole('button', { name: 'ساخت پروفایل' }));
}

beforeEach(async () => {
  await wipeAllData();
  useAppStore.getState().setActiveStudent(null);
  vi.mocked(addStudent).mockClear();
});

afterEach(() => {
  cleanup();
  useAppStore.getState().setActiveStudent(null);
});

describe('ProfilesPage — profile creation', () => {
  it('creates a profile with grade 6 and navigates home', async () => {
    renderProfiles();
    await fillAndSubmit('آرش', '6');

    await waitFor(() => {
      expect(screen.getByText('home-stub')).toBeTruthy();
    });
    const students = await db.students.toArray();
    expect(students).toHaveLength(1);
    expect(students[0].name).toBe('آرش');
    expect(students[0].grade).toBe(6);
    expect(useAppStore.getState().activeStudentId).toBe(students[0].id);
  });

  it('shows a validation message for a too-short name', async () => {
    renderProfiles();
    await fillAndSubmit('آ', '1');
    expect(await screen.findByText('نام باید حداقل ۲ حرف باشد')).toBeTruthy();
    expect(await db.students.count()).toBe(0);
  });

  it('shows a friendly Persian message when IndexedDB rejects the write', async () => {
    vi.mocked(addStudent).mockRejectedValueOnce(
      Object.assign(new Error('denied'), { name: 'SecurityError' }),
    );
    renderProfiles();
    await fillAndSubmit('سارا', '2');

    const error = await screen.findByText(/ناشناس|ذخیره‌سازی/);
    expect(error).toBeTruthy();
    // The page must stay mounted and usable — no white screen, no crash.
    expect(screen.getByRole('button', { name: 'ساخت پروفایل' })).toBeTruthy();
    // And the button is re-enabled so the child can retry.
    expect(screen.getByRole('button', { name: 'ساخت پروفایل' })).not.toBeDisabled();
  });

  it('shows the generic message for unexpected storage failures', async () => {
    vi.mocked(addStudent).mockRejectedValueOnce(new Error('mystery'));
    renderProfiles();
    await fillAndSubmit('مریم', '3');
    expect(await screen.findByText(/ناموفق بود/)).toBeTruthy();
    expect(await db.students.count()).toBe(0);
  });
});
