import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { COLORS, SHAPES } from '../../content/colors-shapes';
import { sfxTap } from '../../services/audio';
import { speakId } from '../../services/speech';
import { useActiveStudent } from '../../hooks/useActiveStudent';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

/**
 * Learn page for the colors & shapes module. Tapping a color or shape
 * speaks its Persian name with the unified AI voice (bundled clip when
 * offline) — a simple, self-paced "listen & repeat" discovery experience.
 */
export function ColorsPage() {
  const navigate = useNavigate();
  const { student } = useActiveStudent();
  const [lastHeard, setLastHeard] = useState<string | null>(null);

  async function hear(label: string, audioId: string) {
    sfxTap();
    setLastHeard(label);
    await speakId(audioId);
    setLastHeard(null);
  }

  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">رنگ‌ها و شکل‌ها</h1>
      <p className="mt-1 text-sm text-slate-500">روی هر رنگ یا شکل بزن تا اسمش را بشنوی.</p>

      {/* Colors */}
      <Card className="mt-4">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">🎨</span>
          <p className="font-black text-slate-800">رنگ‌ها</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => void hear(c.name, `color-${c.id}`)}
              className="flex flex-col items-center gap-1.5 rounded-2xl p-3 transition active:scale-95"
              style={{ backgroundColor: c.softBg }}
            >
              <span
                aria-hidden="true"
                className="h-11 w-11 rounded-full ring-2 ring-white shadow-sm"
                style={{ backgroundColor: c.hex }}
              />
              <span className="font-black text-slate-700">{c.name}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* Shapes */}
      <Card className="mt-4">
        <div className="flex items-center gap-2">
          <span className="text-xl" aria-hidden="true">🔷</span>
          <p className="font-black text-slate-800">شکل‌ها</p>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SHAPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => void hear(s.name, `shape-${s.id}`)}
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-slate-50 p-3 transition active:scale-95 hover:bg-slate-100"
            >
              <svg viewBox="0 0 100 100" className="h-11 w-11" style={{ fill: '#4f46e5' }} aria-hidden="true">
                {/* Static, app-authored SVG inner markup from content/colors-shapes.ts. */}
                <g dangerouslySetInnerHTML={{ __html: s.svg }} />
              </svg>
              <span className="font-black text-slate-700">{s.name}</span>
            </button>
          ))}
        </div>
      </Card>

      {lastHeard && (
        <p className="mt-3 text-center text-sm font-bold text-primary" role="status">
          شنیدی: «{lastHeard}»
        </p>
      )}

      <Card className="mt-4 text-center">
        <p className="text-sm text-slate-600">آماده‌ای اسم رنگ‌ها و شکل‌ها را آزمون بگیری؟</p>
        <Button className="mt-3 w-full" onClick={() => navigate('/colors/quiz')}>
          شروع آزمون رنگ‌ها و شکل‌ها
        </Button>
        {student?.id && (
          <p className="mt-2 text-xs text-slate-400">
            هر پاسخ درست یک قدم به تسلط تو اضافه می‌کند.
          </p>
        )}
      </Card>
    </div>
  );
}
