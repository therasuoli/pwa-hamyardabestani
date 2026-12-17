import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { db } from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { achievements } from '../../content/achievements';
import { MATH_SKILL_LABELS } from '../../core/generators/math-generators';
import { MODULE_LABELS } from '../../content/alphabet';
import { Card } from '../../components/ui/Card';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { StarBadge } from '../../components/ui/StarBadge';
import { Button } from '../../components/ui/Button';
import { toPersianDigits } from '../../utils/persian';

const SKILL_LABELS: Record<string, string> = {
  ...MATH_SKILL_LABELS,
  'letter-name': 'نام حرف‌ها',
  'find-letter': 'شناخت حرف‌ها',
  'next-letter': 'ترتیب الفبا',
  'first-letter-of-word': 'حرف اول کلمه',
  'missing-letter': 'حرف گم‌شده',
  'find-color': 'پیدا کردن رنگ',
  'find-shape': 'شناخت شکل‌ها',
  'shape-color-match': 'ترکیب شکل و رنگ',
};

function skillLabel(skill: string): string {
  if (SKILL_LABELS[skill]) return SKILL_LABELS[skill];
  if (skill.startsWith('handwriting:')) {
    const id = skill.split(':')[1];
    return `خط: ${id}`;
  }
  if (skill.startsWith('dictation:grade-')) {
    const g = Number(skill.split('grade-')[1]);
    if (Number.isFinite(g)) return `املا پایه ${toPersianDigits(g)}`;
  }
  return skill;
}

export function ProgressPage() {
  const { student, loading } = useActiveStudent();

  const progressRows = useLiveQuery(
    async () => {
      if (!student?.id) return [];
      const rows = await db.progress.where('studentId').equals(student.id).toArray();
      return rows.sort((a, b) => b.mastery - a.mastery);
    },
    [student?.id],
  );

  const unlocked = useLiveQuery(
    async () => {
      if (!student?.id) return new Set<string>();
      const rows = await db.achievements.where('studentId').equals(student.id).toArray();
      return new Set(rows.map((r) => r.achievementId));
    },
    [student?.id],
  );

  const recentAttempts = useLiveQuery(
    async () => {
      if (!student?.id) return [];
      const rows = await db.attempts.where('studentId').equals(student.id).toArray();
      return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12);
    },
    [student?.id],
  );

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  if (!student) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای دیدن پیشرفت اول پروفایل انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">پیشرفت {student.name}</h1>
        <StarBadge stars={student.stars} />
      </div>

      <Card className="mt-4">
        <p className="font-black text-slate-800">تسلط مهارت‌ها</p>
        <div className="mt-3 space-y-3">
          {(progressRows ?? []).map((row) => (
            <div key={row.skill}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-bold text-slate-600">{skillLabel(row.skill)}</span>
                <span className="text-slate-400">
                  {toPersianDigits(row.attempts)} تمرین · {toPersianDigits(Math.round((row.correctCount / Math.max(1, row.attempts)) * 100))}٪ درست
                </span>
              </div>
              <ProgressBar
                value={row.mastery}
                showLabel
                color={row.mastery >= 70 ? 'bg-success' : row.mastery >= 40 ? 'bg-primary' : 'bg-accent'}
              />
            </div>
          ))}
          {progressRows !== undefined && progressRows.length === 0 && (
            <p className="text-sm text-slate-400">هنوز تمرینی انجام نشده — از خانه شروع کن!</p>
          )}
        </div>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">دستاورد‌ها</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {achievements.map((def) => {
            const isUnlocked = unlocked?.has(def.id) ?? false;
            return (
              <div
                key={def.id}
                className={`rounded-xl p-3 text-center ${isUnlocked ? 'bg-accent-soft' : 'bg-slate-50 opacity-60'}`}
              >
                <p className="text-2xl" aria-hidden="true">
                  {isUnlocked ? '★' : '☆'}
                </p>
                <p className={`text-sm font-black ${isUnlocked ? 'text-accent' : 'text-slate-400'}`}>{def.title}</p>
                <p className="mt-0.5 text-xs text-slate-400">{def.description}</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">آخرین تمرین‌ها</p>
        <ul className="mt-2 divide-y divide-slate-100">
          {(recentAttempts ?? []).map((a) => (
            <li key={a.id} className="flex items-center justify-between py-2 text-sm">
              <span className="font-bold text-slate-600">
                {MODULE_LABELS[a.module] ?? a.module} · {skillLabel(a.skill)}
              </span>
              <span className={a.correct ? 'font-bold text-success' : 'font-bold text-danger'}>
                {a.correct ? 'درست' : 'نیازمند تمرین'}
              </span>
            </li>
          ))}
          {recentAttempts !== undefined && recentAttempts.length === 0 && (
            <li className="py-2 text-sm text-slate-400">تمرینی ثبت نشده است.</li>
          )}
        </ul>
      </Card>
    </div>
  );
}
