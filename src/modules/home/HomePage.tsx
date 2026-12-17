import { Link } from 'react-router-dom';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';

const MODULES = [
  { to: '/alphabet', title: 'الفبای فارسی', subtitle: `${toPersianDigits(32)} حرف با مثال و آزمون`, color: 'bg-indigo-500' },
  { to: '/math', title: 'ریاضی', subtitle: 'شمارش، جمع، تفریق، ضرب', color: 'bg-emerald-500' },
  { to: '/handwriting', title: 'خط‌نویسی', subtitle: 'حرف‌ها را با انگشت بنویس', color: 'bg-rose-500' },
  { to: '/reading', title: 'خواندن', subtitle: 'حرف گم‌شده کلمه‌ها را پیدا کن', color: 'bg-amber-500' },
  { to: '/games', title: 'بازی‌ها', subtitle: 'حافظه و شمارش سریع', color: 'bg-sky-500' },
];

export function HomePage() {
  const { student, loading } = useActiveStudent();

  if (loading) {
    return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  }

  if (!student) {
    return (
      <div className="py-10">
        <Card className="text-center">
          <p className="text-2xl font-black text-primary">سلام!</p>
          <p className="mt-2 text-slate-600">برای شروع یادگیری، اول پروفایلت را بساز یا انتخاب کن.</p>
          <Link to="/profiles" className="mt-4 inline-block">
            <Button>مدیریت پروفایل‌ها</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-slate-800">سلام {student.name}!</h1>
        <StarBadge stars={student.stars} className="text-base" />
      </div>
      <p className="mt-1 text-slate-500">امروز چه چیزی یاد می‌گیری؟ (پایه {toPersianDigits(student.grade)})</p>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {MODULES.map((m) => (
          <Link key={m.to} to={m.to} className="group">
            <Card className="flex items-center gap-3 transition group-hover:-translate-y-0.5 group-hover:shadow-md">
              <span className={`h-12 w-12 shrink-0 rounded-2xl ${m.color}`} aria-hidden="true" />
              <span>
                <span className="block font-black text-slate-800">{m.title}</span>
                <span className="block text-sm text-slate-500">{m.subtitle}</span>
              </span>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="mt-5 bg-accent-soft">
        <p className="text-sm font-bold text-accent">
          روزی ۱۰ تا ۱۵ دقیقه تمرین کافی است — ادامه بده!
        </p>
      </Card>
    </div>
  );
}
