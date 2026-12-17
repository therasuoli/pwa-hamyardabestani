import type { AchievementDef } from '../types';

export const achievements: AchievementDef[] = [
  {
    id: 'first-steps',
    title: 'اولین قدم‌ها',
    description: 'اولین تمرین خود را کامل کردی',
    check: (s) => s.totalAttempts >= 1,
  },
  {
    id: 'ten-attempts',
    title: 'ده تمرین',
    description: '۱۰ تمرین انجام دادی',
    check: (s) => s.totalAttempts >= 10,
  },
  {
    id: 'fifty-attempts',
    title: 'پنجاه تمرین',
    description: '۵۰ تمرین انجام دادی',
    check: (s) => s.totalAttempts >= 50,
  },
  {
    id: 'stars-25',
    title: '۲۵ ستاره',
    description: '۲۵ ستاره جمع کردی',
    check: (s) => s.stars >= 25,
  },
  {
    id: 'stars-100',
    title: '۱۰۰ ستاره',
    description: '۱۰۰ ستاره جمع کردی',
    check: (s) => s.stars >= 100,
  },
  {
    id: 'sharp-mind',
    title: 'ذهن تیز',
    description: 'در یک مهارت به تسلط ۸۰ درصد رسیدی',
    check: (s) => s.maxMastery >= 80,
  },
];

export function achievementById(id: string): AchievementDef | undefined {
  return achievements.find((a) => a.id === id);
}
