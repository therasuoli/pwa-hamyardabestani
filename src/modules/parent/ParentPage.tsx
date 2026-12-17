import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  accuracyPercent,
  exportAllData,
  getStats,
  importAllData,
  wipeAllData,
} from '../../services/db';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { verifyPin } from '../../utils/crypto';
import { MODULE_LABELS } from '../../content/alphabet';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';
import type { StudentStats } from '../../types';

export function ParentPage() {
  const { student, loading } = useActiveStudent();
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [message, setMessage] = useState('');
  const importFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUnlocked(false);
    setStats(null);
  }, [student?.id]);

  useEffect(() => {
    if (unlocked && student?.id) {
      void getStats(student.id).then(setStats);
    }
  }, [unlocked, student?.id]);

  if (loading) return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  if (!student) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">برای مشاهده گزارش والدین اول پروفایل دانش‌آموز را انتخاب کن.</p>
        <Link to="/profiles" className="mt-3 inline-block">
          <Button>انتخاب پروفایل</Button>
        </Link>
      </Card>
    );
  }

  const hasPin = Boolean(student.pinHash && student.pinSalt);

  async function handleUnlock() {
    if (!student?.pinHash || !student?.pinSalt) return;
    const ok = await verifyPin(pinInput, student.pinSalt, student.pinHash);
    if (ok) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('رمز اشتباه است');
      setPinInput('');
    }
  }

  async function handleExport() {
    const json = await exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `hamyar-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('فایل پشتیبان دانلود شد.');
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text();
      const result = await importAllData(text);
      setMessage(`بازیابی انجام شد — ${toPersianDigits(result.students)} پروفایل بررسی شد.`);
      setStats(await getStats(student!.id!));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'خطا در بازیابی');
    }
  }

  async function handleWipe() {
    if (!window.confirm('همه داده‌های این دستگاه پاک می‌شود. مطمئنی؟')) return;
    await wipeAllData();
    setMessage('همه داده‌ها پاک شد.');
    setStats(null);
  }

  if (hasPin && !unlocked) {
    return (
      <div>
        <h1 className="text-2xl font-black text-slate-800">پنل والدین</h1>
        <Card className="mt-4 text-center">
          <p className="text-slate-600">این پنل با رمز ۴ رقمی «{student.name}» محافظت می‌شود.</p>
          <input
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            placeholder="****"
            dir="ltr"
            className="mx-auto mt-4 block w-40 rounded-xl border-2 border-slate-200 px-3 py-3 text-center text-2xl tracking-widest outline-none focus:border-primary"
            aria-label="رمز والدین"
          />
          {pinError && <p className="mt-2 text-sm font-bold text-danger">{pinError}</p>}
          <Button className="mt-3" onClick={handleUnlock} disabled={pinInput.length !== 4}>
            ورود
          </Button>
        </Card>
      </div>
    );
  }

  const moduleEntries = stats
    ? Object.entries(stats.moduleAccuracy).filter(([m]) => (stats.moduleAccuracy[m]?.attempts ?? 0) > 0)
    : [];

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">پنل والدین</h1>
      <p className="mt-1 text-slate-500">گزارش یادگیری {student.name} — پایه {toPersianDigits(student.grade)}</p>

      {stats && (
        <Card className="mt-4">
          <div className="flex items-center justify-between">
            <span className="font-black text-slate-800">خلاصه</span>
            <StarBadge stars={stats.stars} />
          </div>
          <ul className="mt-3 space-y-1 text-sm text-slate-600">
            <li>مجموع تمرین‌ها: {toPersianDigits(stats.totalAttempts)}</li>
            <li>پاسخ درست در اولین تلاش: {toPersianDigits(stats.totalCorrect)}</li>
            <li>بهترین تسلط: {toPersianDigits(stats.maxMastery)}٪</li>
          </ul>
        </Card>
      )}

      {stats && (
        <Card className="mt-4">
          <p className="font-black text-slate-800">دقت هر بخش</p>
          <div className="mt-3 space-y-2">
            {moduleEntries.map(([m, acc]) => (
              <div key={m} className="flex items-center justify-between text-sm">
                <span className="font-bold text-slate-600">{MODULE_LABELS[m] ?? m}</span>
                <span className="text-slate-500">
                  {toPersianDigits(accuracyPercent(acc.correct, acc.attempts))}٪ ({toPersianDigits(acc.attempts)} تمرین)
                </span>
              </div>
            ))}
            {moduleEntries.length === 0 && <p className="text-sm text-slate-400">هنوز تمرینی ثبت نشده است.</p>}
          </div>
        </Card>
      )}

      <Card className="mt-4">
        <p className="font-black text-slate-800">مدیریت داده</p>
        <p className="mt-1 text-sm text-slate-500">
          همه داده‌ها فقط روی همین دستگاه ذخیره می‌شود. برای جابه‌جایی، پشتیبان بگیر.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={handleExport}>
            گرفتن پشتیبان
          </Button>
          <Button variant="secondary" onClick={() => importFileRef.current?.click()}>
            بازیابی پشتیبان
          </Button>
          <input
            ref={importFileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = '';
            }}
          />
          <Button variant="danger" onClick={handleWipe}>
            پاک کردن همه داده‌ها
          </Button>
        </div>
        {message && <p className="mt-3 rounded-xl bg-primary-soft p-2 text-sm font-bold text-primary">{message}</p>}
      </Card>

      <Card className="mt-4 bg-accent-soft">
        <p className="text-sm font-bold text-accent">
          پیشنهاد: روزی ۱۰ تا ۱۵ دقیقه تمرین، همراه با تشویق، بهترین نتیجه را دارد.
        </p>
      </Card>
    </div>
  );
}
