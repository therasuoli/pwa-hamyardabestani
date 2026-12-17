import { beforeEach, describe, expect, it } from 'vitest';
import {
  accuracyPercent,
  addStudent,
  addStars,
  checkAchievements,
  db,
  deleteStudent,
  exportAllData,
  getStats,
  importAllData,
  recordAttempt,
  wipeAllData,
} from './db';

beforeEach(async () => {
  await wipeAllData();
});

describe('students', () => {
  it('adds a student with defaults', async () => {
    const s = await addStudent({ name: 'آرش', grade: 1 });
    expect(s.id).toBe(1);
    expect(s.name).toBe('آرش');
    expect(s.stars).toBe(0);
    expect(s.pinHash).toBeUndefined();
  });

  it('trims the name', async () => {
    const s = await addStudent({ name: '  سارا  ', grade: 2 });
    expect(s.name).toBe('سارا');
  });

  it('deletes a student and all related rows', async () => {
    const s = await addStudent({ name: 'نازنین', grade: 3 });
    await recordAttempt({ studentId: s.id!, module: 'math', skill: 'addition', itemId: 'q', correct: true, attemptsUsed: 1, responseTimeMs: 900, hintsUsed: 0 });
    await deleteStudent(s.id!);
    expect(await db.students.get(s.id!)).toBeUndefined();
    expect(await db.attempts.where('studentId').equals(s.id!).count()).toBe(0);
    expect(await db.progress.where('studentId').equals(s.id!).count()).toBe(0);
  });
});

describe('recordAttempt', () => {
  it('updates mastery, progress counters and stars', async () => {
    const s = await addStudent({ name: 'امیر', grade: 1 });
    await recordAttempt({ studentId: s.id!, module: 'math', skill: 'addition', itemId: 'q1', correct: true, attemptsUsed: 1, responseTimeMs: 1200, hintsUsed: 0 });
    const row = await db.progress.get([s.id!, 'addition']);
    expect(row).toBeDefined();
    expect(row!.mastery).toBe(30); // initial 10 + 20 for a perfect answer
    expect(row!.attempts).toBe(1);
    expect(row!.correctCount).toBe(1);
    expect(new Date(row!.nextDue).getTime()).toBeGreaterThan(new Date().getTime());

    const after = await db.students.get(s.id!);
    expect(after!.stars).toBe(1);
  });

  it('accumulates across attempts', async () => {
    const s = await addStudent({ name: 'پریا', grade: 2 });
    for (let i = 0; i < 3; i++) {
      await recordAttempt({ studentId: s.id!, module: 'math', skill: 'subtraction', itemId: `q${i}`, correct: true, attemptsUsed: 1, responseTimeMs: 800, hintsUsed: 0 });
    }
    const row = await db.progress.get([s.id!, 'subtraction']);
    expect(row!.attempts).toBe(3);
    expect(row!.correctCount).toBe(3);
    expect(row!.mastery).toBe(70); // 10 + 20*3
    expect((await db.students.get(s.id!))!.stars).toBe(3);
  });

  it('records failures without stars', async () => {
    const s = await addStudent({ name: 'کاوه', grade: 1 });
    const res = await recordAttempt({ studentId: s.id!, module: 'alphabet', skill: 'letter-name', itemId: 'q', correct: false, attemptsUsed: 3, responseTimeMs: 5000, hintsUsed: 1 });
    expect(res.starsEarned).toBe(0);
    expect((await db.students.get(s.id!))!.stars).toBe(0);
    const row = await db.progress.get([s.id!, 'letter-name']);
    expect(row!.mastery).toBe(0);
  });
});

describe('stats & achievements', () => {
  it('computes stats per module', async () => {
    const s = await addStudent({ name: 'مینا', grade: 2 });
    await recordAttempt({ studentId: s.id!, module: 'math', skill: 'addition', itemId: 'q', correct: true, attemptsUsed: 1, responseTimeMs: 700, hintsUsed: 0 });
    await recordAttempt({ studentId: s.id!, module: 'math', skill: 'addition', itemId: 'q2', correct: false, attemptsUsed: 2, responseTimeMs: 700, hintsUsed: 0 });
    const stats = await getStats(s.id!);
    expect(stats.totalAttempts).toBe(2);
    expect(stats.totalCorrect).toBe(1);
    expect(stats.moduleAccuracy.math).toEqual({ attempts: 2, correct: 1 });
    expect(stats.maxMastery).toBeGreaterThan(0);
  });

  it('unlocks first-steps achievement', async () => {
    const s = await addStudent({ name: 'شهاب', grade: 1 });
    await recordAttempt({ studentId: s.id!, module: 'reading', skill: 'missing-letter', itemId: 'q', correct: true, attemptsUsed: 1, responseTimeMs: 1000, hintsUsed: 0 });
    const unlocked = await checkAchievements(s.id!);
    expect(unlocked.map((u) => u.achievementId)).toContain('first-steps');
    // second run does not duplicate
    const again = await checkAchievements(s.id!);
    expect(again).toHaveLength(0);
    expect(await db.achievements.where('studentId').equals(s.id!).count()).toBe(1);
  });
});

describe('stars helpers', () => {
  it('addStars increases the balance and ignores non-positive values', async () => {
    const s = await addStudent({ name: 'لؤلؤ', grade: 3 });
    await addStars(s.id!, 5);
    expect((await db.students.get(s.id!))!.stars).toBe(5);
    await addStars(s.id!, 0);
    expect((await db.students.get(s.id!))!.stars).toBe(5);
  });
});

describe('export / import', () => {
  it('round-trips all tables', async () => {
    const s = await addStudent({ name: 'رضا', grade: 1 });
    await recordAttempt({ studentId: s.id!, module: 'reading', skill: 'missing-letter', itemId: 'q', correct: true, attemptsUsed: 1, responseTimeMs: 1000, hintsUsed: 0 });
    await checkAchievements(s.id!);
    const json = await exportAllData();
    await wipeAllData();
    const res = await importAllData(json);
    expect(res.students).toBe(1);
    expect((await db.students.toArray())[0].name).toBe('رضا');
    expect(await db.attempts.count()).toBe(1);
    expect(await db.achievements.count()).toBe(1);
  });

  it('rejects invalid backups', async () => {
    await expect(importAllData('not json')).rejects.toThrow();
    await expect(importAllData(JSON.stringify({ app: 'other' }))).rejects.toThrow();
  });
});

describe('accuracyPercent', () => {
  it('computes clamped percentage', () => {
    expect(accuracyPercent(3, 4)).toBe(75);
    expect(accuracyPercent(0, 0)).toBe(0);
    expect(accuracyPercent(5, 5)).toBe(100);
  });
});
