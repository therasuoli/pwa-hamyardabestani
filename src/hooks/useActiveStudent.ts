import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../services/db';
import { useAppStore } from '../store/app-store';
import type { Student } from '../types';

export function useActiveStudent(): { student: Student | null; loading: boolean } {
  const activeStudentId = useAppStore((s) => s.activeStudentId);
  const student = useLiveQuery(
    async () => {
      if (activeStudentId === null) return null;
      const found = await db.students.get(activeStudentId);
      return found ?? null;
    },
    [activeStudentId],
  );
  return { student: student ?? null, loading: student === undefined };
}
