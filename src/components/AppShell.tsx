import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useActiveStudent } from '../hooks/useActiveStudent';
import { StarBadge } from './ui/StarBadge';
import { AudioHintToast } from './AudioHintToast';

const TABS = [
  { to: '/', label: 'خانه', icon: '🏠' },
  { to: '/games', label: 'بازی‌ها', icon: '🎮' },
  { to: '/progress', label: 'پیشرفت', icon: '📊' },
  { to: '/parent', label: 'والدین', icon: '👪' },
  { to: '/settings', label: 'تنظیمات', icon: '⚙️' },
];

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { student } = useActiveStudent();
  const isHome = location.pathname === '/';

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-surface">
      <AudioHintToast />

      <header className="sticky top-0 z-10 bg-gradient-to-l from-violet-600 via-primary to-indigo-500 shadow-toy">
        <div className="flex items-center gap-2 px-3 py-2.5">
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

      <main className="flex-1 px-4 pb-28 pt-4">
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

      <nav className="pb-safe fixed inset-x-0 bottom-0 z-10 mx-auto max-w-lg border-t border-slate-100 bg-white/95 backdrop-blur">
        <ul className="grid grid-cols-5">
          {TABS.map((tab) => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 py-2 transition ${isActive ? 'text-primary' : 'text-slate-400'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={`text-xl transition-transform ${isActive ? 'scale-110 drop-shadow-sm' : 'grayscale-[35%]'}`}
                    >
                      {tab.icon}
                    </span>
                    <span className={`text-[11px] font-black ${isActive ? 'text-primary' : 'text-slate-400'}`}>
                      {tab.label}
                    </span>
                    <span
                      className={`h-1 w-6 rounded-full transition ${isActive ? 'bg-primary' : 'bg-transparent'}`}
                      aria-hidden="true"
                    />
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
