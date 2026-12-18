import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { db, addStudent, deleteStudent } from '../../services/db';
import { useAppStore } from '../../store/app-store';
import { hashPin, isValidPinFormat, randomSalt } from '../../utils/crypto';
import { friendlyStorageError, withTimeout } from '../../utils/async';
import { toPersianDigits } from '../../utils/persian';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import type { Grade } from '../../types';

/** Give slow/locked IndexedDB operations at most 10 seconds before failing loudly. */
const DB_TIMEOUT_MS = 10_000;

const studentSchema = z.object({
  name: z.string().trim().min(2, 'نام باید حداقل ۲ حرف باشد').max(30, 'نام خیلی بلند است'),
  // Grade is stored as a NUMBER in component state (the select uses
  // setGrade(Number(...)) for grades 1–6). The old schema used z.enum of
  // STRINGS, so EVERY submit failed validation with a raw English Zod
  // message — «خطا در بخش ساخت پروفایل». Keep it numeric.
  grade: z.number().int().min(1, 'پایه را انتخاب کن').max(6, 'پایه را انتخاب کن'),
  pin: z
    .string()
    .refine((v) => v === '' || isValidPinFormat(v), 'رمز باید دقیقاً ۴ رقم باشد'),
});

export function ProfilesPage() {
  const navigate = useNavigate();
  const activeStudentId = useAppStore((s) => s.activeStudentId);
  const setActiveStudent = useAppStore((s) => s.setActiveStudent);
  const students = useLiveQuery(async () => {
    try {
      return await db.students.toArray();
    } catch (err) {
      // Keep the page usable even when IndexedDB is blocked or unavailable.
      console.warn('[hamyar] students query failed:', err);
      return [];
    }
  }, []);

  const [showForm, setShowForm] = useState(false);
  // Auto-open the creation form for brand-new users. The previous
  // `useState(students?.length === 0)` always evaluated while students was
  // still undefined (liveQuery had not resolved yet), so the form never
  // auto-opened — a first-time child just saw a lonely button.
  useEffect(() => {
    if (students !== undefined && students.length === 0) setShowForm(true);
  }, [students]);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState<Grade>(1);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    const parsed = studentSchema.safeParse({ name, grade, pin });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'اطلاعات را کامل کن');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let pinHash: string | undefined;
      let pinSalt: string | undefined;
      if (parsed.data.pin !== '') {
        pinSalt = randomSalt();
        pinHash = await hashPin(parsed.data.pin, pinSalt);
      }
      const student = await withTimeout(
        addStudent({
          name: parsed.data.name,
          grade: parsed.data.grade as Grade,
          pinHash,
          pinSalt,
        }),
        DB_TIMEOUT_MS,
        'ساخت پروفایل بیش از حد طول کشید',
      );
      setActiveStudent(student.id ?? null);
      setName('');
      setPin('');
      setShowForm(false);
      navigate('/');
    } catch (err) {
      // The student sees a clear Persian message instead of a silent failure.
      setError(friendlyStorageError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm('همه اطلاعات این دانش‌آموز پاک می‌شود. مطمئنی؟')) return;
    try {
      await withTimeout(deleteStudent(id), DB_TIMEOUT_MS, 'حذف پروفایل بیش از حد طول کشید');
      if (activeStudentId === id) setActiveStudent(null);
    } catch (err) {
      window.alert(friendlyStorageError(err));
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">پروفایل‌ها</h1>
      <p className="mt-1 text-slate-500">هر دانش‌آموز یک پروفایل جداگانه با پیشرفت مخصوص خودش دارد.</p>

      <div className="mt-4 space-y-3">
        {(students ?? []).map((s) => (
          <Card key={s.id} className={`flex items-center gap-3 ${activeStudentId === s.id ? 'border-primary' : ''}`}>
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-black text-white"
              style={{ backgroundColor: s.avatarColor }}
            >
              {s.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 font-black text-slate-800">
                {s.name}
                {activeStudentId === s.id && (
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">فعال</span>
                )}
              </p>
              <p className="mt-0.5 flex items-center gap-2 text-sm text-slate-500">
                پایه {toPersianDigits(s.grade)}
                <StarBadge stars={s.stars} />
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <Button
                variant={activeStudentId === s.id ? 'secondary' : 'primary'}
                className="px-3 py-1.5 text-sm"
                onClick={() => {
                  setActiveStudent(s.id ?? null);
                  navigate('/');
                }}
              >
                انتخاب
              </Button>
              <Button variant="ghost" className="px-3 py-1.5 text-sm text-danger" onClick={() => handleDelete(s.id ?? 0)}>
                حذف
              </Button>
            </div>
          </Card>
        ))}
        {students !== undefined && students.length === 0 && !showForm && (
          <Card className="text-center text-slate-500">هنوز پروفایلی نداری.</Card>
        )}
      </div>

      {showForm ? (
        <Card className="mt-4">
          <p className="font-black text-slate-800">دانش‌آموز جدید</p>
          <div className="mt-3 space-y-3">
            <div>
              <label htmlFor="student-name" className="mb-1 block text-sm font-bold text-slate-600">
                نام
              </label>
              <input
                id="student-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثلاً آرش"
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 outline-none focus:border-primary"
              />
            </div>
            <div>
              <label htmlFor="student-grade" className="mb-1 block text-sm font-bold text-slate-600">
                پایه
              </label>
              <select
                id="student-grade"
                value={grade}
                onChange={(e) => setGrade(Number(e.target.value) as Grade)}
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 outline-none focus:border-primary"
              >
                <option value="1">اول ابتدایی</option>
                <option value="2">دوم ابتدایی</option>
                <option value="3">سوم ابتدایی</option>
                <option value="4">چهارم ابتدایی</option>
                <option value="5">پنجم ابتدایی</option>
                <option value="6">ششم ابتدایی</option>
              </select>
            </div>
            <div>
              <label htmlFor="student-pin" className="mb-1 block text-sm font-bold text-slate-600">
                رمز والدین (اختیاری)
              </label>
              <input
                id="student-pin"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder="۴ رقم"
                className="w-full rounded-xl border-2 border-slate-200 px-3 py-2.5 text-center tracking-widest outline-none focus:border-primary"
                dir="ltr"
              />
              <p className="mt-1 text-xs text-slate-400">
                این رمز برای باز کردن پنل والدین استفاده می‌شود و فقط به‌صورت هش ذخیره می‌شود.
              </p>
            </div>
            {error && <p className="rounded-xl bg-red-50 p-2 text-sm font-bold text-danger">{error}</p>}
            <div className="flex gap-2">
              <Button onClick={handleCreate} disabled={busy}>
                {busy ? 'در حال ساخت…' : 'ساخت پروفایل'}
              </Button>
              {students !== undefined && students.length > 0 && (
                <Button variant="ghost" onClick={() => setShowForm(false)}>
                  انصراف
                </Button>
              )}
            </div>
          </div>
        </Card>
      ) : (
        <Button className="mt-4 w-full" onClick={() => setShowForm(true)}>
          افزودن دانش‌آموز
        </Button>
      )}
    </div>
  );
}
