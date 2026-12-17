import { toPersianDigits } from '../../utils/persian';

interface ProgressBarProps {
  value: number; // 0..100
  showLabel?: boolean;
  color?: string;
}

export function ProgressBar({ value, showLabel = false, color = 'bg-primary' }: ProgressBarProps) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="w-full">
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${v}%` }} />
      </div>
      {showLabel && <div className="mt-1 text-xs font-medium text-slate-500">{toPersianDigits(v)}٪</div>}
    </div>
  );
}
