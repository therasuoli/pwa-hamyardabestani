import Dexie, { type Table } from 'dexie';
import type {
  AchievementRecord,
  Attempt,
  ModuleName,
  ProgressRecord,
  Student,
  StudentStats,
} from '../types';
import { INITIAL_MASTERY, updateMastery } from '../core/learning-engine';
import { scheduleNext } from '../core/srs';
import { achievements } from '../content/achievements';
import { clamp } from '../core/learning-engine';

export const AVATAR_COLORS = ['#4f46e5', '#e11d48', '#059669', '#d97706', '#0284c7', '#7c3aed'];

export class HamyarDB extends Dexie {
  students!: Table<Student, number>;
  attempts!: Table<Attempt, number>;
  progress!: Table<ProgressRecord, [number, string]>;
  achievements!: Table<AchievementRecord, [number, string]>;

  constructor() {
    super('hamyar-dabestani');
    this.version(1).stores({
      students: '++id, name, createdAt',
      attempts: '++id, studentId, module, skill, createdAt',
      progress: '[studentId+skill], studentId, nextDue',
      achievements: '[studentId+achievementId], studentId',
    });
  }
}

export const db = new HamyarDB();

export interface AddStudentInput {
  name: string;
  grade: 1 | 2 | 3 | 4 | 5 | 6;
  pinHash?: string;
  pinSalt?: string;
}

export async function addStudent(input: AddStudentInput): Promise<Student> {
  const count = await db.students.count();
  const student: Student = {
    name: input.name.trim(),
    grade: input.grade,
    avatarColor: AVATAR_COLORS[count % AVATAR_COLORS.length],
    stars: 0,
    createdAt: new Date().toISOString(),
  };
  if (input.pinHash) {
    student.pinHash = input.pinHash;
    student.pinSalt = input.pinSalt;
  }
  const id = await db.students.add(student);
  return { ...student, id };
}

export async function deleteStudent(id: number): Promise<void> {
  await db.transaction('rw', db.students, db.attempts, db.progress, db.achievements, async () => {
    await db.students.delete(id);
    await db.attempts.where('studentId').equals(id).delete();
    await db.progress.where('studentId').equals(id).delete();
    await db.achievements.where('studentId').equals(id).delete();
  });
}

export interface RecordAttemptInput {
  studentId: number;
  module: ModuleName;
  skill: string;
  itemId: string;
  correct: boolean;
  attemptsUsed: number;
  responseTimeMs: number;
  hintsUsed: number;
}

/** Persist one attempt, update mastery/SRS progress and award stars. */
export async function recordAttempt(input: RecordAttemptInput): Promise<{ starsEarned: number }> {
  const starsEarned = input.correct ? 1 : 0;
  const attempt: Attempt = { ...input, createdAt: new Date().toISOString() };
  await db.transaction('rw', db.attempts, db.progress, db.students, async () => {
    await db.attempts.add(attempt);
    const existing = await db.progress.get([input.studentId, input.skill]);
    const now = new Date();
    const mastery = updateMastery(existing?.mastery ?? INITIAL_MASTERY, input);
    const record: ProgressRecord = {
      studentId: input.studentId,
      skill: input.skill,
      module: input.module,
      mastery,
      attempts: (existing?.attempts ?? 0) + 1,
      correctCount: (existing?.correctCount ?? 0) + (input.correct ? 1 : 0),
      lastPracticed: now.toISOString(),
      nextDue: scheduleNext(now, mastery).toISOString(),
    };
    await db.progress.put(record);
    if (starsEarned > 0) {
      const student = await db.students.get(input.studentId);
      if (student) {
        await db.students.update(input.studentId, { stars: student.stars + starsEarned });
      }
    }
  });
  return { starsEarned };
}

export async function addStars(studentId: number, stars: number): Promise<void> {
  if (stars <= 0) return;
  const student = await db.students.get(studentId);
  if (student) {
    await db.students.update(studentId, { stars: student.stars + stars });
  }
}

export async function getStats(studentId: number): Promise<StudentStats> {
  const [attempts, student, progressRows] = await Promise.all([
    db.attempts.where('studentId').equals(studentId).toArray(),
    db.students.get(studentId),
    db.progress.where('studentId').equals(studentId).toArray(),
  ]);
  const moduleAccuracy: Record<string, { attempts: number; correct: number }> = {};
  for (const a of attempts) {
    const m = moduleAccuracy[a.module] ?? { attempts: 0, correct: 0 };
    m.attempts += 1;
    if (a.correct) m.correct += 1;
    moduleAccuracy[a.module] = m;
  }
  return {
    totalAttempts: attempts.length,
    totalCorrect: attempts.filter((a) => a.correct).length,
    stars: student?.stars ?? 0,
    moduleAccuracy,
    maxMastery: progressRows.reduce((mx, r) => Math.max(mx, r.mastery), 0),
  };
}

/** Unlock any achievements whose condition is now met; returns newly unlocked. */
export async function checkAchievements(studentId: number): Promise<AchievementRecord[]> {
  const stats = await getStats(studentId);
  const owned = new Set(
    (await db.achievements.where('studentId').equals(studentId).toArray()).map(
      (a) => a.achievementId,
    ),
  );
  const unlocked: AchievementRecord[] = [];
  for (const def of achievements) {
    if (!owned.has(def.id) && def.check(stats)) {
      const rec: AchievementRecord = {
        studentId,
        achievementId: def.id,
        unlockedAt: new Date().toISOString(),
      };
      await db.achievements.add(rec);
      unlocked.push(rec);
    }
  }
  return unlocked;
}

export interface BackupFile {
  app: 'hamyar-dabestani';
  schemaVersion: 1;
  exportedAt: string;
  students: Student[];
  attempts: Attempt[];
  progress: ProgressRecord[];
  achievements: AchievementRecord[];
}

export async function exportAllData(): Promise<string> {
  const [students, attempts, progress, achievementsRows] = await Promise.all([
    db.students.toArray(),
    db.attempts.toArray(),
    db.progress.toArray(),
    db.achievements.toArray(),
  ]);
  const backup: BackupFile = {
    app: 'hamyar-dabestani',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    students,
    attempts,
    progress,
    achievements: achievementsRows,
  };
  return JSON.stringify(backup, null, 2);
}

/** Merge a backup file into the local database (existing ids are updated). */
export async function importAllData(json: string): Promise<{ students: number }> {
  let data: BackupFile;
  try {
    data = JSON.parse(json) as BackupFile;
  } catch {
    throw new Error('فایل پشتیبان معتبر نیست');
  }
  if (data?.app !== 'hamyar-dabestani' || data.schemaVersion !== 1) {
    throw new Error('فایل پشتیبان معتبر نیست');
  }
  await db.transaction('rw', db.students, db.attempts, db.progress, db.achievements, async () => {
    for (const s of data.students ?? []) await db.students.put(s);
    for (const a of data.attempts ?? []) await db.attempts.put(a);
    for (const p of data.progress ?? []) await db.progress.put(p);
    for (const a of data.achievements ?? []) await db.achievements.put(a);
  });
  return { students: (data.students ?? []).length };
}

export async function wipeAllData(): Promise<void> {
  await Promise.all([
    db.students.clear(),
    db.attempts.clear(),
    db.progress.clear(),
    db.achievements.clear(),
  ]);
}

export function accuracyPercent(correct: number, attempts: number): number {
  if (attempts === 0) return 0;
  return Math.round(clamp((correct / attempts) * 100, 0, 100));
}
