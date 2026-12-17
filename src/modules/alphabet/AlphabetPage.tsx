import { Link } from 'react-router-dom';
import { PERSIAN_ALPHABET } from '../../content/alphabet';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { toPersianDigits } from '../../utils/persian';

export function AlphabetPage() {
  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">الفبای فارسی</h1>
      <p className="mt-1 text-slate-500">روی هر حرف بزن تا شکل‌ها و کلمه نمونه‌اش را ببینی.</p>

      <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
        {PERSIAN_ALPHABET.map((letter) => (
          <Link
            key={letter.id}
            to={`/alphabet/${letter.id}`}
            className="flex flex-col items-center rounded-2xl border border-slate-100 bg-white py-3 shadow-sm transition hover:border-primary-light"
          >
            <span className="text-4xl font-black text-primary">{letter.char}</span>
            <span className="mt-1 text-xs font-bold text-slate-500">{letter.name}</span>
          </Link>
        ))}
      </div>

      <Card className="mt-5 flex items-center justify-between">
        <div>
          <p className="font-black text-slate-800">آزمون الفبا</p>
          <p className="text-sm text-slate-500">{toPersianDigits(10)} سؤال از همه حرف‌ها</p>
        </div>
        <Link to="/alphabet/quiz">
          <Button>شروع آزمون</Button>
        </Link>
      </Card>
    </div>
  );
}
