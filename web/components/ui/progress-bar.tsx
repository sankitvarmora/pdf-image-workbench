import { cn } from '@/lib/utils';

const tones = { primary: 'bg-primary', success: 'bg-success', error: 'bg-error' };

export function ProgressBar({
  value,
  label,
  tone = 'primary',
  className,
}: {
  /** 0 to 100. */
  value: number;
  label: string;
  tone?: keyof typeof tones;
  className?: string;
}) {
  const percent = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn('h-2 w-full bg-line', className)}
    >
      <div className={cn('h-full', tones[tone])} style={{ width: `${percent}%` }} />
    </div>
  );
}
