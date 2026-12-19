import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useActiveStudent } from '../hooks/useActiveStudent';
import { StarBadge } from './ui/StarBadge';
import { AudioHintToast } from './AudioHintToast';
import { sfxTap } from '../services/audio';
import { AiBadge, TabIcon, type TabIconName } from './ui/TabIcon';

interface Tab {
  to: string;
  label: string;
  icon: TabIconName;
  /** The smart-assistant tab is drawn as a raised gradient button. */
  ai?: boolean;
}

/** Only the four busiest destinations stay in the toolbar. */
const TABS: Tab[] = [
  { to: '/', label: 'خانه', icon: 'home' },
  { to: '/games', label: 'بازی‌ها', icon: 'games' },
  { to: '/assistant', label: 'دانشیار هوشمند', icon: 'assistant', ai: true },
  { to: '/progress', label: 'پیشرفت', icon: 'progress' },
];

/** Everything else lives in the «بیشتر» sheet — one tap away, never crowded. */
const MORE_ITEMS: Tab[] = [
  { to: '/schedule', label: 'برنامه کلاسی', icon: 'schedule' },
  { to: '/books', label: 'کتاب‌های درسی', icon: 'books' },
  { to: '/profiles', label: 'تغییر دانش‌آموز', icon: 'profile' },
  { to: '/parent', label: 'پنل والدین', icon: 'parent' },
  { to: '/settings', label: 'تنظیمات', icon: 'settings' },
];

const MORE_ACTIVE_PREFIXES = ['/parent', '/settings', '/profiles', '/schedule', '/books'];

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { student } = useActiveStudent();
  const [moreOpen, setMoreOpen] = useState(false);
  const isHome = location.pathname === '/';
  const moreActive = MORE_ACTIVE_PREFIXES.some((p) => location.pathname.startsWith(p));

  // Navigating away (including from the sheet itself) always closes it.
  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  // Escape closes the sheet for keyboard users.
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-surface md:max-w-2xl lg:max-w-4xl xl:max-w-6xl">
      <AudioHintToast />

      <header className="sticky top-0 z-10 bg-gradient-to-l from-violet-600 via-primary to-indigo-500 shadow-toy">
        <div className="flex items-center gap-2 px-3 py-2.5 md:px-6">
          {isHome ? (
            <Link to="/" className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 text-xl font-black text-white backdrop-blur">
                🦉
              </span>
              <span className="font-black text-white">همیار دبستانی</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/20 text-xl font-bold text-white transition active:scale-90"
              aria-label="بازگشت"
            >
              ›
            </button>
          )}
          <div className="flex-1" />
          {student ? (
            <Link
              to="/profiles"
              className="flex items-center gap-2 rounded-2xl bg-white/15 px-2 py-1.5 backdrop-blur transition hover:bg-white/25"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-black text-white ring-2 ring-white/60"
                style={{ backgroundColor: student.avatarColor }}
              >
                {student.name.slice(0, 1)}
              </span>
              <span className="font-bold text-white">{student.name}</span>
              <StarBadge stars={student.stars} tone="onDark" />
            </Link>
          ) : (
            <Link
              to="/profiles"
              className="rounded-2xl bg-white px-4 py-2 text-sm font-black text-primary shadow-sm transition active:scale-95"
            >
              انتخاب پروفایل
            </Link>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-4 md:px-8">
        <Outlet />

        <footer className="mt-8 border-t border-slate-100 pt-4 text-center">
          <p className="text-xs font-bold text-slate-500">مکمل کمک آموزشی در منزل پایه اول تا ششم دبستان .</p>
          <p className="mt-1 text-xs font-bold text-slate-500">توسعه دهنده هادی رسولی</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-400">
            هشدار : این وب اپلیکیشن،کمک آموزشی جهت کمک به مربیان و والدین می‌باشد . جایگزین تحصیل حضوری در مدارس
            نیست .
          </p>
        </footer>
      </main>

      {/* «بیشتر» bottom sheet — the calm home of the low-traffic pages. */}
      {moreOpen && (
        <div className="fixed inset-0 z-20" role="dialog" aria-modal="true" aria-label="منوی بیشتر">
          <button
            type="button"
            aria-label="بستن منو"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 w-full bg-slate-900/40 backdrop-blur-[2px]"
          />
          <div className="pb-safe absolute inset-x-0 bottom-0 mx-auto max-w-lg rounded-t-3xl border-t border-slate-100 bg-white p-4 shadow-toy md:max-w-2xl lg:max-w-4xl xl:max-w-6xl">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-200" aria-hidden="true" />
            <p className="px-1 font-black text-slate-800">بیشتر</p>
            <div className="mt-2 space-y-1.5">
              {MORE_ITEMS.map((item) => (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    sfxTap();
                    setMoreOpen(false);
                    navigate(item.to);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-right transition hover:bg-slate-100 active:scale-[0.98]"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
                    <TabIcon name={item.icon} className="h-5 w-5" />
                  </span>
                  <span className="flex-1 font-black text-slate-700">{item.label}</span>
                  <span className="text-lg text-slate-300" aria-hidden="true">
                    ‹
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-10 mx-auto max-w-lg border-t border-slate-100 bg-white/95 backdrop-blur md:max-w-2xl lg:max-w-4xl xl:max-w-6xl">
        <ul className="grid grid-cols-5">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex">
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex w-full flex-col items-center justify-end gap-0.5 pt-2 transition ${
                    tab.ai ? '' : isActive ? 'text-primary' : 'text-slate-400'
                  }`
                }
              >
                {({ isActive }) =>
                  tab.ai ? (
                    <>
                      <span
                        className={`relative -mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-primary to-indigo-500 text-white shadow-toy transition ${
                          isActive ? 'scale-110' : 'opacity-95'
                        }`}
                      >
                        <TabIcon name={tab.icon} className="h-6 w-6" />
                        <AiBadge className="absolute -right-1 -top-2.5 h-4 w-4" textClass="text-[8px]" />
                      </span>
                      <span
                        className={`max-w-[72px] text-[10px] font-black leading-[13px] ${
                          isActive ? 'text-primary' : 'text-slate-500'
                        }`}
                      >
                        {tab.label}
                      </span>
                      <span
                        className={`h-1 w-6 rounded-full transition ${isActive ? 'bg-primary' : 'bg-transparent'}`}
                        aria-hidden="true"
                      />
                    </>
                  ) : (
                    <>
                      <TabIcon
                        name={tab.icon}
                        className={`h-[22px] w-[22px] transition-transform ${
                          isActive ? 'scale-110' : 'opacity-80'
                        }`}
                      />
                      <span className={`text-[10px] font-black ${isActive ? 'text-primary' : 'text-slate-400'}`}>
                        {tab.label}
                      </span>
                      <span
                        className={`h-1 w-6 rounded-full transition ${isActive ? 'bg-primary' : 'bg-transparent'}`}
                        aria-hidden="true"
                      />
                    </>
                  )
                }
              </NavLink>
            </li>
          ))}
          <li className="flex">
            <button
              type="button"
              onClick={() => {
                sfxTap();
                setMoreOpen((v) => !v);
              }}
              aria-expanded={moreOpen}
              aria-label="منوی بیشتر"
              className={`flex w-full flex-col items-center justify-end gap-0.5 pt-2 transition ${
                moreActive ? 'text-primary' : 'text-slate-400'
              }`}
            >
              <TabIcon
                name="more"
                className={`h-[22px] w-[22px] transition-transform ${moreActive ? 'scale-110' : 'opacity-80'}`}
              />
              <span className={`text-[10px] font-black ${moreActive ? 'text-primary' : 'text-slate-400'}`}>
                بیشتر
              </span>
              <span
                className={`h-1 w-6 rounded-full transition ${moreActive ? 'bg-primary' : 'bg-transparent'}`}
                aria-hidden="true"
              />
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
