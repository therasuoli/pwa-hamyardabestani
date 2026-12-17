import { Link } from 'react-router-dom';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';

const APP_VERSION = '0.1.0';

export function SettingsPage() {
  const { student, loading } = useActiveStudent();

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">تنظیمات</h1>

      <Card className="mt-4">
        <p className="font-black text-slate-800">دانش‌آموز فعال</p>
        {loading ? (
          <p className="mt-2 text-sm text-slate-400">در حال بارگذاری…</p>
        ) : student ? (
          <div className="mt-2 flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full font-black text-white"
              style={{ backgroundColor: student.avatarColor }}
            >
              {student.name.slice(0, 1)}
            </span>
            <div className="flex-1">
              <p className="font-bold text-slate-700">{student.name}</p>
              <p className="text-sm text-slate-500">پایه {toPersianDigits(student.grade)}</p>
            </div>
            <StarBadge stars={student.stars} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-500">پروفایلی انتخاب نشده است.</p>
        )}
        <Link to="/profiles" className="mt-3 inline-block">
          <Button variant="secondary">تغییر پروفایل</Button>
        </Link>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">داده‌ها و پشتیبان</p>
        <p className="mt-1 text-sm text-slate-500">
          همه اطلاعات فقط روی همین دستگاه (بدون سرور) ذخیره می‌شود. گرفتن پشتیبان و بازیابی در پنل والدین است.
        </p>
        <Link to="/parent" className="mt-3 inline-block">
          <Button variant="secondary">رفتن به پنل والدین</Button>
        </Link>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">نصب روی گوشی</p>
        <p className="mt-1 text-sm text-slate-500">
          همیار دبستانی یک اپ آفلاین است: در مرورگر گوشی، از منو گزینه «افزودن به صفحه اصلی» را انتخاب کن تا مثل
          بقیه اپ‌ها باز شود — حتی بدون اینترنت.
        </p>
      </Card>

      <Card className="mt-4">
        <p className="font-black text-slate-800">درباره همیار دبستانی</p>
        <ul className="mt-2 space-y-1 text-sm text-slate-600">
          <li>نسخه: {toPersianDigits('0.1.0')}</li>
          <li>مجوز: MIT (متن‌باز و رایگان)</li>
          <li>فونت: وزیرمتن (مجوز آزاد SIL OFL)</li>
          <li>داده‌ها: ذخیره محلی در مرورگر (IndexedDB)</li>
        </ul>
        <p className="mt-3 text-xs text-slate-400">
          این برنامه به یاد «عبدالعزیز رسولی» تقدیم شده است — ایده اولیه از اپ اندروید همیار دبستانی.
        </p>
      </Card>
    </div>
  );
}
