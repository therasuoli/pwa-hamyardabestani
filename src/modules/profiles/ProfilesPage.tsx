import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { db, addStudent, deleteStudent } from '../../services/db';
import { useAppStore } from '../../store/app-store';
import { hashPin, isValidPinFormat, randomSalt } from '../../utils/crypto';
import { toPersianDigits } from '../../utils/persian';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import type { Grade } from '../../types';

const studentSchema = z.object({
  name: z.string().trim().min(2, 'نام باید حداقل ۲ حرف باشد').max(30, 'نام خیلی بلند است'),
  grade: z.enum(['1', '2', '3', '4', '5', '6']),
  pin: z
    .string()
    .refine((v) => v === '' || isValidPinFormat(v), 'رمز باید دقیقاً ۴ رقم باشد'),
});

export function ProfilesPage() {
  const navigate = useNavigate();
  const activeStudentId = useAppStore((s) => s.activeStudentId);
  const setActiveStudent = useAppStore((s) => s.setActiveStudent);
  const students = useLiveQuery(() => db.students.toArray(), []);

  const [showForm, setShowForm] = useState(students?.length === 0);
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
      const student = await addStudent({
        name: parsed.data.name,
        grade: Number(parsed.data.grade) as Grade,
        pinHash,
        pinSalt,
      });
      setActiveStudent(student.id ?? null);
      setName('');
      setPin('');
      setShowForm(false);
      navigate('/');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm('همه اطلاعات این دانش‌آموز پاک می‌شود. مطمئنی؟')) return;
    await deleteStudent(id);
    if (activeStudentId === id) setActiveStudent(null);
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
