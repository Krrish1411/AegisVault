import { cn } from '@/lib/utils';

const MONOGRAM_TONES = [
  'bg-sky-500/15 text-sky-400 border-sky-500/30',
  'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  'bg-indigo-500/15 text-indigo-400 border-indigo-500/30',
  'bg-amber-500/15 text-amber-400 border-amber-500/30',
  'bg-rose-500/15 text-rose-400 border-rose-500/30',
] as const;

function getDeterministicToneClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_TONES[hash % MONOGRAM_TONES.length]!;
}

export interface BrandMonogramProps {
  title: string;
  badgeText?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function BrandMonogram({
  title,
  badgeText,
  size = 'md',
  className,
}: BrandMonogramProps) {
  const display = (badgeText || title.trim().charAt(0) || '?').toUpperCase();
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 text-xs rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 text-lg rounded-xl'
        : 'h-10 w-10 text-sm rounded-xl';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'border flex items-center justify-center font-display font-bold shrink-0 select-none',
        sizeClass,
        getDeterministicToneClass(title || display),
        className
      )}
    >
      {display.slice(0, 3)}
    </div>
  );
}
