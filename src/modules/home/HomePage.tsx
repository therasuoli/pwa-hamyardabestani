import { Link } from 'react-router-dom';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';
import { formatJalaliLong, persianWeekday } from '../../utils/jalali';
import { SHIFT_LABELS, effectiveShift, useScheduleStore } from '../../store/schedule-store';
import { sfxTap } from '../../services/audio';
import { speakId } from '../../services/speech';
import { GRADE_LABELS } from '../../content/dictation';
import { TabIcon } from '../../components/ui/TabIcon';

const MODULES = [
  { to: '/alphabet', icon: '🔤', title: 'الفبای فارسی', subtitle: '۳۲ حرف با صدا و آزمون', color: 'bg-indigo-50', chip: 'bg-indigo-100' },
  { to: '/math', icon: '🔢', title: 'ریاضی', subtitle: 'از شمارش تا تقسیم — پایه ۱ تا ۶', color: 'bg-emerald-50', chip: 'bg-emerald-100' },
  { to: '/dictation', icon: '📝', title: 'املا', subtitle: 'گوش کن و کلمه را بساز', color: 'bg-teal-50', chip: 'bg-teal-100' },
  { to: '/colors', icon: '🎨', title: 'رنگ‌ها و شکل‌ها', subtitle: '۱۰ رنگ و ۸ شکل با صدا', color: 'bg-pink-50', chip: 'bg-pink-100' },
  { to: '/handwriting', icon: '✍️', title: 'خط‌نویسی', subtitle: 'داخل شکل خود حرف بنویس', color: 'bg-rose-50', chip: 'bg-rose-100' },
  { to: '/reading', icon: '📖', title: 'خواندن', subtitle: 'حرف گم‌شده را پیدا کن', color: 'bg-amber-50', chip: 'bg-amber-100' },
  { to: '/games', icon: '🎮', title: 'بازی‌ها', subtitle: 'حافظه، شمارش و گوش دادن', color: 'bg-sky-50', chip: 'bg-sky-100' },
  { to: '/assistant', icon: '✨', title: 'دانشیار هوشمند', subtitle: 'پرسش و پاسخ و داستان با هوش مصنوعی', color: 'bg-violet-50', chip: 'bg-violet-100' },
] as const;

function ModuleIcon({ module }: { module: (typeof MODULES)[number] }) {
  if (module.to === '/assistant') {
    // The smart assistant is marked with the modern «Ai» sparkles symbol.
    return (
      <span
        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-primary to-indigo-500 text-white shadow-toy"
        aria-hidden="true"
      >
        <TabIcon name="assistant" className="h-8 w-8" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-4xl ${module.chip}`}
      aria-hidden="true"
    >
      {module.icon}
    </span>
  );
}

export function HomePage() {
  const { student, loading } = useActiveStudent();
  const schedule = useScheduleStore();
  const today = new Date();
  const todayShift = effectiveShift(schedule, today);
  const todaySubjects = (schedule.days[persianWeekday(today)] ?? []).length;

  if (loading) {
    return <div className="py-16 text-center text-slate-400">در حال بارگذاری…</div>;
  }

  if (!student) {
    return (
      <div className="py-10">
        <Card className="text-center">
          <p className="text-6xl animate-float" aria-hidden="true">🦉</p>
          <p className="mt-3 text-2xl font-black text-primary">سلام!</p>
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
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-violet-600 via-primary to-indigo-500 p-5 text-white shadow-toy">
        <button
          type="button"
          onClick={() => void speakId('fx-welcome')}
          aria-label="پخش سلام و خوش‌آمد"
          className="absolute left-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 active:scale-90"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M15.5 8.8a4.4 4.4 0 0 1 0 6.4M18.2 6.3a8 8 0 0 1 0 11.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </button>
        <div className="flex items-center gap-4">
          <span className="animate-glow flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/20 text-4xl backdrop-blur" aria-hidden="true">
            🦉
          </span>
          <div>
            <h1 className="text-2xl font-black">سلام {student.name}!</h1>
            <p className="mt-0.5 text-sm text-white/85">
              امروز چه چیزی یاد می‌گیری؟ (پایه {toPersianDigits(student.grade)} — {GRADE_LABELS[student.grade]})
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/15 px-4 py-2.5 backdrop-blur">
          <span className="text-sm font-bold">ستاره‌های تو</span>
          <StarBadge stars={student.stars} tone="onDark" className="text-base" />
        </div>
      </div>

      {/* Today — Shamsi date + class shift, one tap to the full schedule */}
      <Link to="/schedule" onClick={() => sfxTap()} className="mt-4 block">
        <Card className="flex items-center gap-3 border-0 bg-sky-50 shadow-card transition hover:shadow-md">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-primary">
            <TabIcon name="schedule" className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-slate-800">{formatJalaliLong(today)}</span>
            <span className="block text-xs text-slate-500">
              {todayShift
                ? `شیفت ${SHIFT_LABELS[todayShift]} — ${
                    todaySubjects > 0 ? `${toPersianDigits(todaySubjects)} درس امروز` : 'برنامه امروز را ببین'
                  }`
                : 'امروز تعطیل است — برنامه هفته را ببین'}
            </span>
          </span>
          <span className="text-2xl text-slate-300" aria-hidden="true">‹</span>
        </Card>
      </Link>

      {/* Modules — two-column grid of compact vertical cards */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        {MODULES.map((m) => (
          <Link key={m.to} to={m.to} className="group" onClick={() => sfxTap()}>
            <Card
              className={`flex h-full flex-col items-center gap-2 border-0 p-4 text-center ${m.color} shadow-card transition group-hover:-translate-y-0.5 group-hover:shadow-md`}
            >
              <ModuleIcon module={m} />
              <span className="block font-black text-slate-800">{m.title}</span>
              <span className="block text-[11px] leading-[17px] text-slate-500">{m.subtitle}</span>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-5 rounded-3xl border border-amber-100 bg-accent-soft p-4 text-center">
        <p className="text-sm font-black text-accent">
          🌞 روزی ۱۰ تا ۱۵ دقیقه تمرین کافی است — ادامه بده!
        </p>
      </div>
    </div>
  );
}
