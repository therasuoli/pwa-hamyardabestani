import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { StarBadge } from '../../components/ui/StarBadge';
import { toPersianDigits } from '../../utils/persian';
import { dateKey, formatJalaliLong, persianWeekday } from '../../utils/jalali';
import { SHIFT_LABELS, effectiveShift, useScheduleStore } from '../../store/schedule-store';
import { sfxTap } from '../../services/audio';
import { speakId } from '../../services/speech';
import { GRADE_LABELS } from '../../content/dictation';
import { getDailyTeacherTip } from '../../services/ai-content';
import { AiBadge, ModuleGlyph, MODULE_TILE_GRADIENTS, type ModuleIconName } from '../../components/ui/TabIcon';

/** Home modules — modern stroke glyphs on per-module gradient tiles. */
interface HomeModule {
  to: string;
  icon: ModuleIconName;
  title: string;
  subtitle: string;
  /** Soft card tint behind the tile. */
  color: string;
}

const MODULES: readonly HomeModule[] = [
  { to: '/alphabet', icon: 'alphabet', title: 'الفبای فارسی', subtitle: '۳۲ حرف با صدا و آزمون', color: 'bg-indigo-50' },
  { to: '/math', icon: 'math', title: 'ریاضی', subtitle: 'از شمارش تا تقسیم — پایه ۱ تا ۶', color: 'bg-emerald-50' },
  { to: '/dictation', icon: 'dictation', title: 'املا', subtitle: 'گوش کن و کلمه را بساز', color: 'bg-teal-50' },
  { to: '/colors', icon: 'colors', title: 'رنگ‌ها و شکل‌ها', subtitle: '۱۰ رنگ و ۸ شکل با صدا', color: 'bg-pink-50' },
  { to: '/handwriting', icon: 'handwriting', title: 'خط‌نویسی', subtitle: 'داخل شکل خود حرف بنویس', color: 'bg-rose-50' },
  { to: '/reading', icon: 'reading', title: 'خواندن', subtitle: 'حرف گم‌شده را پیدا کن', color: 'bg-amber-50' },
  { to: '/books', icon: 'books', title: 'کتاب‌های درسی', subtitle: 'دروس، تمرین و کتاب رسمی پایه ۱ تا ۶', color: 'bg-blue-50' },
  { to: '/games', icon: 'games', title: 'بازی‌ها', subtitle: 'حافظه، شمارش و گوش دادن', color: 'bg-sky-50' },
  { to: '/assistant', icon: 'assistant', title: 'دانشیار هوشمند', subtitle: 'پرسش و پاسخ و داستان با هوش مصنوعی', color: 'bg-violet-50' },
] as const;

/** Time-of-day greeting — the hero speaks like a real teacher would. */
function greetingForHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'صبح بخیر';
  if (hour >= 12 && hour < 14) return 'ظهر بخیر';
  if (hour >= 14 && hour < 19) return 'عصر بخیر';
  return 'شب بخیر';
}

function ModuleIcon({ module }: { module: HomeModule }) {
  if (module.to === '/assistant') {
    return (
      <span
        className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-toy ${MODULE_TILE_GRADIENTS.assistant}`}
        aria-hidden="true"
      >
        <ModuleGlyph name="assistant" className="h-7 w-7" />
        <AiBadge className="absolute -right-1 -top-1.5 h-4 w-4" textClass="text-[8px]" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${
        MODULE_TILE_GRADIENTS[module.icon]
      }`}
      aria-hidden="true"
    >
      <ModuleGlyph name={module.icon} className="h-7 w-7" />
    </span>
  );
}

interface TipState {
  tip: string;
  fromAi: boolean;
}

export function HomePage() {
  const { student, loading } = useActiveStudent();
  const schedule = useScheduleStore();
  const today = new Date();
  const todayShift = effectiveShift(schedule, today);
  const todaySubjects = (schedule.days[persianWeekday(today)] ?? []).length;
  const [tip, setTip] = useState<TipState | null>(null);

  // «پیام امروز دانشیار» — the teacher-style daily message (AI, cached
  // per day; honest bundled fallback offline). Never blocks the hero.
  useEffect(() => {
    if (!student) return;
    let alive = true;
    const subjects = schedule.days[persianWeekday(today)] ?? [];
    void getDailyTeacherTip(student.grade, subjects, dateKey(today)).then((result) => {
      if (alive) setTip(result);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.id, student?.grade]);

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
          <Link
            to="/profiles"
            onClick={() => sfxTap()}
            className="mt-4 inline-block rounded-xl bg-primary px-6 py-3 font-bold text-white shadow transition active:scale-95"
          >
            مدیریت پروفایل‌ها
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div>
      {/* Smart hero — greeting by time of day, Shamsi plan line and the
          AI teacher's daily message, on a modern layered gradient. */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-violet-600 via-primary to-indigo-500 p-5 text-white shadow-toy">
        {/* decorative light blobs */}
        <div className="pointer-events-none absolute -left-10 -top-12 h-36 w-36 rounded-full bg-white/15 blur-2xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-8 top-16 h-28 w-28 rounded-full bg-white/10 blur-xl" aria-hidden="true" />

        <button
          type="button"
          onClick={() => void speakId('fx-welcome')}
          aria-label="پخش سلام و خوش‌آمد"
          className="absolute left-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-white transition hover:bg-white/30 active:scale-90"
        >
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M15.5 8.8a4.4 4.4 0 0 1 0 6.4M18.2 6.3a8 8 0 0 1 0 11.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
        </button>

        <div className="relative flex items-center gap-4">
          <span className="animate-glow flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/20 text-4xl backdrop-blur" aria-hidden="true">
            🦉
          </span>
          <div>
            <h1 className="text-2xl font-black">
              {greetingForHour(today.getHours())} {student.name}!
            </h1>
            <p className="mt-0.5 text-sm text-white/85">
              پایه {toPersianDigits(student.grade)} — {GRADE_LABELS[student.grade]}
            </p>
          </div>
        </div>

        <div className="relative mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-white/15 px-3 py-2.5 backdrop-blur">
            <p className="text-[11px] font-bold text-white/80">ستاره‌های تو</p>
            <StarBadge stars={student.stars} tone="onDark" className="mt-0.5 text-base" />
          </div>
          <Link
            to="/schedule"
            onClick={() => sfxTap()}
            className="rounded-2xl bg-white/15 px-3 py-2.5 backdrop-blur transition hover:bg-white/25"
          >
            <p className="text-[11px] font-bold text-white/80">{formatJalaliLong(today)}</p>
            <p className="mt-0.5 text-sm font-black">
              {todayShift
                ? `شیفت ${SHIFT_LABELS[todayShift]} · ${todaySubjects > 0 ? `${toPersianDigits(todaySubjects)} درس` : 'برنامه را ببین'}`
                : 'امروز تعطیل'}
            </p>
          </Link>
        </div>

        {/* The AI teacher's daily message — shown only once generated, so
            the layout never jumps; a bundled honest tip appears offline. */}
        {tip && (
          <div className="relative mt-3 rounded-2xl bg-white/95 px-3.5 py-3 text-slate-700 shadow-sm">
            <div className="flex items-center gap-1.5">
              {tip.fromAi ? (
                <AiBadge className="h-4 w-4" textClass="text-[8px]" />
              ) : (
                <span aria-hidden="true">🌟</span>
              )}
              <p className="text-[11px] font-black text-primary">پیام امروز</p>
            </div>
            <p className="mt-1 text-[13px] font-bold leading-6">{tip.tip}</p>
          </div>
        )}
      </div>

      {/* Modules — modern gradient glyph tiles; wider columns on bigger
          screens so a desktop sees 3–4 tiles per row (5 on large
          monitors), not a stretched pair */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {MODULES.map((m) => (
          <Link key={m.to} to={m.to} className="group" onClick={() => sfxTap()}>
            <Card
              className={`flex h-full items-center gap-2.5 border-0 p-3.5 ${m.color} shadow-card transition group-hover:-translate-y-0.5 group-hover:shadow-md`}
            >
              <ModuleIcon module={m} />
              <span className="min-w-0">
                <span className="block font-black text-slate-800">{m.title}</span>
                <span className="block text-[10px] leading-4 text-slate-500">{m.subtitle}</span>
              </span>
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
