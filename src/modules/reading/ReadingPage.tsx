import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Link } from 'react-router-dom';

export function ReadingPage() {
  return (
    <div>
      <h1 className="text-2xl font-black text-slate-800">خواندن</h1>
      <p className="mt-1 text-slate-500">حرف گم‌شده کلمه‌ها را پیدا کن و کلمه‌ها را کامل بخوان.</p>

      <Card className="mt-4">
        <p className="font-black text-slate-800">تمرین «حرف گم‌شده»</p>
        <p className="mt-1 text-sm text-slate-500">
          یک حرف از کلمه حذف شده است؛ از بین گزینه‌ها حرف درست را انتخاب کن. اگر کمک خواستی، معنی کلمه را نشان می‌دهیم.
        </p>
        <Link to="/reading/quiz" className="mt-3 inline-block">
          <Button>شروع تمرین</Button>
        </Link>
      </Card>
    </div>
  );
}
