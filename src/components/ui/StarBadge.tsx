import { toPersianDigits } from '../../utils/persian';

export function StarBadge({ stars, className = '' }: { stars: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent ${className}`}
    >
      <span aria-hidden="true">★</span>
      <span>{toPersianDigits(stars)}</span>
    </span>
  );
}

export function StarsRow({ count, className = '' }: { count: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 text-accent ${className}`} aria-label={`${count} ستاره`}>
      {Array.from({ length: Math.max(0, Math.min(3, count)) }, (_, i) => (
        <span key={i} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}
