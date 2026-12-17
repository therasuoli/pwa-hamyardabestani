import { Link } from 'react-router-dom';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

const GAMES = [
  {
    to: '/games/listen',
    icon: '🎧',
    title: 'گوش کن و پیدا کن',
    subtitle: 'صدای حرف را بشنو و خودش را پیدا کن',
    color: 'bg-violet-50',
    chip: 'bg-violet-100',
  },
  {
    to: '/games/memory',
    icon: '🃏',
    title: 'بازی حافظه',
    subtitle: 'جفت حرف‌های یکسان را پیدا کن',
    color: 'bg-sky-50',
    chip: 'bg-sky-100',
  },
  {
    to: '/games/count',
    icon: '⏱️',
    title: 'شمارش سریع',
    subtitle: 'در یک دقیقه چند نقطه می‌شماری؟',
    color: 'bg-emerald-50',
    chip: 'bg-emerald-100',
  },
];

export function GamesPage() {
  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">بازی‌ها</h1>
      <p className="mt-1 text-slate-500">یادگیری با بازی — و ستاره هم بگیر!</p>

      <div className="mt-4 space-y-3">
        {GAMES.map((g) => (
          <Link key={g.to} to={g.to}>
            <Card className={`flex items-center gap-3 border-0 ${g.color} shadow-card transition hover:shadow-md`}>
              <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl ${g.chip}`} aria-hidden="true">
                {g.icon}
              </span>
              <span className="flex-1">
                <span className="block font-black text-slate-800">{g.title}</span>
                <span className="block text-sm text-slate-500">{g.subtitle}</span>
              </span>
              <Button variant="secondary" className="px-4 py-1.5 text-sm">
                شروع
              </Button>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
