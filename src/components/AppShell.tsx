import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useActiveStudent } from '../hooks/useActiveStudent';
import { StarBadge } from './ui/StarBadge';

const TABS = [
  { to: '/', label: 'خانه' },
  { to: '/games', label: 'بازی‌ها' },
  { to: '/progress', label: 'پیشرفت' },
  { to: '/parent', label: 'والدین' },
  { to: '/settings', label: 'تنظیمات' },
];

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { student } = useActiveStudent();
  const isHome = location.pathname === '/';

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col bg-surface">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-100 bg-white/90 px-3 py-2 backdrop-blur">
        {isHome ? (
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-lg font-black text-white">
              هـ
            </span>
            <span className="font-black text-primary">همیار دبستانی</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-600"
            aria-label="بازگشت"
          >
            ›
          </button>
        )}
        <div className="flex-1" />
        {student ? (
          <Link to="/profiles" className="flex items-center gap-2 rounded-xl bg-primary-soft px-2 py-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-black text-white" style={{ backgroundColor: student.avatarColor }}>
              {student.name.slice(0, 1)}
            </span>
            <span className="text-sm font-bold text-primary">{student.name}</span>
            <StarBadge stars={student.stars} />
          </Link>
        ) : (
          <Link to="/profiles" className="rounded-xl bg-primary px-3 py-2 text-sm font-bold text-white">
            انتخاب پروفایل
          </Link>
        )}
      </header>

      <main className="flex-1 px-4 pb-24 pt-4">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-lg border-t border-slate-100 bg-white/95 backdrop-blur">
        <ul className="grid grid-cols-5">
          {TABS.map((tab) => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center py-2 text-xs font-bold ${isActive ? 'text-primary' : 'text-slate-400'}`
                }
              >
                <span aria-hidden="true">•</span>
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
