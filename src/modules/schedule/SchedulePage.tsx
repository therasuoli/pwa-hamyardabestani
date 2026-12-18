import { useEffect, useMemo, useState } from 'react';
import { dateToJalali, formatJalaliLong, jalaliMonthName, persianWeekday } from '../../utils/jalali';
import {
  PERSIAN_WEEKDAYS_SHORT,
  SHIFT_LABELS,
  SHIFT_MODE_LABELS,
  effectiveShift,
  rotationWeekIndex,
  useScheduleStore,
  type ShiftMode,
} from '../../store/schedule-store';
import {
  buildAnnouncement,
  notifyPermission,
  requestNotifyPermission,
  type NotifyPermission,
} from '../../services/schedule-notifier';
import { speakPersian, cancelPersianSpeech } from '../../services/speech';
import { sfxTap, playAlarmChime } from '../../services/audio';
import { toPersianDigits } from '../../utils/persian';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

const SHIFT_MODES: ShiftMode[] = ['morning', 'afternoon', 'rotating'];

function shiftChip(shift: 'morning' | 'afternoon' | null): JSX.Element {
  if (!shift) {
    return <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-400">تعطیل</span>;
  }
  const cls = shift === 'morning' ? 'bg-amber-100 text-amber-700' : 'bg-indigo-100 text-indigo-700';
  return <span className={`rounded-full px-3 py-1 text-xs font-black ${cls}`}>شیفت {SHIFT_LABELS[shift]}</span>;
}

/** Parse a parent's free-text subject list («فارسی، ریاضی») into an array. */
function parseSubjects(raw: string): string[] {
  return raw
    .split(/[،,;\n]+/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter((s) => s.length > 0 && s.length <= 20)
    .slice(0, 8);
}

function Toggle({ label, description, checked, onChange }: { label: string; description: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        sfxTap();
        onChange(!checked);
      }}
      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-right transition hover:bg-slate-100"
    >
      <span className="min-w-0">
        <span className="block font-black text-slate-700">{label}</span>
        <span className="block text-xs text-slate-500">{description}</span>
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-success' : 'bg-slate-300'}`} aria-hidden="true">
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'right-1' : 'right-6'}`} />
      </span>
    </button>
  );
}

export function SchedulePage() {
  const store = useScheduleStore();
  const [now] = useState(() => new Date());
  const [permission, setPermission] = useState<NotifyPermission>(() => notifyPermission());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [drafts, setDrafts] = useState<string[]>(() => store.days.map((d) => d.join('، ')));
  const [saveNote, setSaveNote] = useState('');

  const weekday = persianWeekday(now);
  const jalali = dateToJalali(now);
  const announcement = useMemo(() => buildAnnouncement(store, now), [store, now]);

  // The Saturday of the current Persian week (rotation parity stays consistent within one view).
  const weekDays = useMemo(() => {
    const saturday = new Date(now);
    saturday.setDate(saturday.getDate() - weekday);
    return PERSIAN_WEEKDAYS_SHORT.map((_, i) => {
      const d = new Date(saturday);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [now, weekday]);

  useEffect(() => () => cancelPersianSpeech(), []);

  function handleSpeak(): void {
    sfxTap();
    if (speaking) {
      cancelPersianSpeech();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    void speakPersian(announcement.spoken).then(() => setSpeaking(false));
  }

  async function handleRequestPermission(): Promise<void> {
    sfxTap();
    setPermission(await requestNotifyPermission());
  }

  function commitDay(i: number): void {
    const subjects = parseSubjects(drafts[i] ?? '');
    store.setDaySubjects(i, subjects);
    sfxTap();
    setSaveNote(`برنامه ${PERSIAN_WEEKDAYS_SHORT[i]} ثبت شد`);
    window.setTimeout(() => setSaveNote(''), 2500);
  }

  const editableDays = PERSIAN_WEEKDAYS_SHORT.map((_, i) => i).filter((i) => i !== 6 && (i !== 5 || store.thursdayOn));
  const thisWeekShift = effectiveShift(store, now);
  const weekIndex = rotationWeekIndex(store.rotationAnchorDate, now);

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">برنامه کلاسی</h1>
      <p className="mt-1 text-slate-500">برنامه‌ی مدرسه‌ی تو با تاریخ شمسی، شیفت صبح و عصر و زنگ روزانه</p>

      {/* Today */}
      <Card className="mt-4 border-0 bg-gradient-to-l from-violet-600 via-primary to-indigo-500 text-white shadow-toy">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-lg font-black">{formatJalaliLong(now)}</p>
            <p className="mt-0.5 text-sm text-white/85">
              {toPersianDigits(jalali.jd)} {jalaliMonthName(jalali.jm)} {toPersianDigits(jalali.jy)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSpeak}
            aria-label="شنیدن برنامه امروز"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 transition hover:bg-white/30 active:scale-90"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
              <path d="M11 5 6.5 9H3v6h3.5L11 19V5Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M15.5 8.8a4.4 4.4 0 0 1 0 6.4M18.2 6.3a8 8 0 0 1 0 11.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/15 px-4 py-3 backdrop-blur">
          <span className="text-sm font-bold">امروز</span>
          {shiftChip(thisWeekShift)}
        </div>
        {thisWeekShift ? (
          <ul className="mt-3 space-y-1.5">
            {(store.days[weekday] ?? []).map((s, i) => (
              <li key={`${s}-${i}`} className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-sm font-black">
                  {toPersianDigits(i + 1)}
                </span>
                <span className="font-bold">{s}</span>
              </li>
            ))}
            {(store.days[weekday] ?? []).length === 0 && (
              <li className="rounded-2xl bg-white/10 px-4 py-2 text-sm text-white/85">برای امروز درسی ثبت نشده است.</li>
            )}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl bg-white/10 px-4 py-3 text-sm font-bold text-white/90">
            امروز تعطیل است — استراحت و بازی!
          </p>
        )}
      </Card>

      {/* This week */}
      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <p className="font-black text-slate-800">این هفته</p>
          {store.shiftMode === 'rotating' && (
            <span className="text-xs font-bold text-slate-500">هفته‌ی {toPersianDigits(weekIndex + 1)} چرخش</span>
          )}
        </div>
        <ul className="mt-3 space-y-1.5">
          {PERSIAN_WEEKDAYS_SHORT.map((day, i) => {
            const shift = effectiveShift(store, weekDays[i]);
            const subjects = store.days[i] ?? [];
            const isToday = i === weekday;
            return (
              <li
                key={day}
                className={`flex items-center gap-2 rounded-2xl px-3 py-2 ${isToday ? 'bg-primary-soft ring-1 ring-primary/30' : 'bg-slate-50'}`}
              >
                <span className={`w-16 shrink-0 text-sm font-black ${isToday ? 'text-primary' : 'text-slate-600'}`}>{day}</span>
                {shiftChip(shift)}
                <span className="min-w-0 flex-1 truncate text-xs text-slate-500">{shift ? subjects.join('، ') || '—' : ''}</span>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Parent settings */}
      <Card className="mt-4">
        <button
          type="button"
          onClick={() => {
            sfxTap();
            setSettingsOpen((v) => !v);
          }}
          aria-expanded={settingsOpen}
          className="flex w-full items-center justify-between"
        >
          <span className="font-black text-slate-800">تنظیمات والدین</span>
          <span className="text-slate-400" aria-hidden="true">
            {settingsOpen ? '▾' : '‹'}
          </span>
        </button>

        {settingsOpen && (
          <div className="mt-3 space-y-4">
            {/* Shift mode */}
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-black text-slate-700">شیفت مدرسه</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {SHIFT_MODES.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      sfxTap();
                      store.setShiftMode(m);
                    }}
                    aria-pressed={store.shiftMode === m}
                    className={`rounded-2xl px-2 py-2 text-sm font-black transition ${
                      store.shiftMode === m ? 'bg-primary text-white shadow' : 'bg-white text-slate-500 border border-slate-200'
                    }`}
                  >
                    {SHIFT_MODE_LABELS[m]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {store.shiftMode === 'rotating'
                  ? `چرخشی: یک هفته صبح، هفته بعد عصر. هفته‌ی فعلی: ${thisWeekShift ? SHIFT_LABELS[thisWeekShift] : 'تعطیل'}.`
                  : 'ثابت: همه‌ی روزهای مدرسه با همین شیفت است.'}
              </p>
            </div>

            {/* Thursday */}
            <Toggle
              label="کلاس پنجشنبه"
              description="پنجشنبه‌ها معمولاً تعطیل است؛ اگر مدرسه‌ی شما پنجشنبه کلاس دارد، فعالش کن."
              checked={store.thursdayOn}
              onChange={store.setThursdayOn}
            />
            <p className="-mt-2 px-2 text-xs text-slate-400">جمعه همیشه تعطیل است.</p>

            {/* Subjects editor */}
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-black text-slate-700">درس‌های هر روز</p>
              <p className="mt-1 text-xs text-slate-500">درس‌ها را با ویرگول جدا کن؛ بعد از هر تغییر، دکمه‌ی ثبت را بزن.</p>
              <div className="mt-2 space-y-2">
                {editableDays.map((i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-sm font-black text-slate-600">{PERSIAN_WEEKDAYS_SHORT[i]}</span>
                    <input
                      value={drafts[i] ?? ''}
                      onChange={(e) => setDrafts((d) => d.map((x, j) => (j === i ? e.target.value : x)))}
                      onBlur={() => commitDay(i)}
                      dir="rtl"
                      className="min-w-0 flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm font-bold outline-none focus:border-primary"
                      aria-label={`درس‌های ${PERSIAN_WEEKDAYS_SHORT[i]}`}
                    />
                  </div>
                ))}
              </div>
              {saveNote && <p className="mt-2 text-xs font-bold text-success">{saveNote}</p>}
            </div>

            {/* Alarm */}
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-black text-slate-700">زنگ روزانه</p>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="time"
                  value={store.alarmTime}
                  onChange={(e) => {
                    if (e.target.value) store.setAlarmTime(e.target.value);
                  }}
                  dir="ltr"
                  className="rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-lg font-black tracking-widest outline-none focus:border-primary"
                  aria-label="ساعت زنگ روزانه"
                />
                <Button variant="secondary" onClick={() => playAlarmChime()}>
                  آزمایش زنگ
                </Button>
              </div>
              <div className="mt-2">
                <Toggle
                  label="زنگ هر روز روشن باشد"
                  description="در ساعت تعیین‌شده، برنامه‌ی امروز با صدا و اعلان اعلام می‌شود."
                  checked={store.alarmEnabled}
                  onChange={store.setAlarmEnabled}
                />
              </div>
            </div>

            {/* Notifications */}
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-black text-slate-700">اعلان روزانه</p>
              <div className="mt-2">
                <Toggle
                  label="نمایش برنامه در اعلان‌ها"
                  description="هر روز ساعت زنگ، اعلانِ برنامه‌ی همان روز نشان داده می‌شود."
                  checked={store.notifyEnabled}
                  onChange={(v) => {
                    store.setNotifyEnabled(v);
                    if (v && permission === 'default') void handleRequestPermission();
                  }}
                />
              </div>
              <div className="mt-2">
                {permission === 'granted' && <p className="text-xs font-bold text-success">اعلان‌ها فعال است.</p>}
                {permission === 'denied' && (
                  <p className="text-xs font-bold text-danger">اعلان‌ها مسدود شده — از تنظیمات مرورگر گوشی دوباره فعالش کن.</p>
                )}
                {permission === 'default' && (
                  <Button variant="secondary" onClick={() => void handleRequestPermission()}>
                    فعال‌کردن اعلان‌ها
                  </Button>
                )}
                {permission === 'unsupported' && <p className="text-xs text-slate-400">این مرورگر اعلان را پشتیبانی نمی‌کند.</p>}
              </div>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                زنگ و اعلان وقتی کار می‌کنند که برنامه باز باشد یا به‌صورت اپ نصب شده باشد؛ مرورگر بسته، اجازه‌ی زنگ‌زدن ندارد.
              </p>
            </div>
          </div>
        )}
      </Card>

      <Card className="mt-4 bg-primary-soft">
        <p className="text-sm font-bold text-primary">
          هر شب با والدین برنامه‌ی فردا را مرور کن و وسایل درس‌ها را آماده کن — عادت خوب دانش‌آموزان منظم!
        </p>
      </Card>
    </div>
  );
}
