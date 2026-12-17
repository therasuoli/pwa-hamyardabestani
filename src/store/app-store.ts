import { create } from 'zustand';
import type { Student } from '../types';
import { db } from '../services/db';

const STORAGE_KEY = 'hamyar.activeStudentId';

function readStoredId(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

interface AppState {
  activeStudentId: number | null;
  setActiveStudent: (id: number | null) => void;
}

export const useAppStore = create<AppState>((set) => ({
  activeStudentId: readStoredId(),
  setActiveStudent: (id) => {
    try {
      if (id === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, String(id));
    } catch {
      // storage unavailable — keep in-memory state only
    }
    set({ activeStudentId: id });
  },
}));

/** Fetch the active student record from IndexedDB (live-updating). */
export async function getActiveStudent(): Promise<Student | null> {
  const id = useAppStore.getState().activeStudentId;
  if (id === null) return null;
  const student = await db.students.get(id);
  return student ?? null;
}
