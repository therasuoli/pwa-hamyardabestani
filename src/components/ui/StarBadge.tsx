import { toPersianDigits } from '../../utils/persian';

const STAR_TONES = {
  accent: 'bg-accent-soft text-accent',
  onDark: 'bg-white/20 text-white',
} as const;

export function StarBadge({
  stars,
  className = '',
  tone = 'accent',
}: {
  stars: number;
  className?: string;
  /** 'onDark' renders a translucent badge for colored headers. */
  tone?: keyof typeof STAR_TONES;
}) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold ${STAR_TONES[tone]} ${className}`}>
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
