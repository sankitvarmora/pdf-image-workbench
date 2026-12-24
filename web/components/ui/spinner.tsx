import { cn } from '@/lib/utils';

export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      aria-hidden="true"
      className={cn('size-5 flex-none animate-spin', className)}
    >
      <circle cx="12" cy="12" r="9" opacity={0.3} />
      <path d="M12 3a9 9 0 0 1 9 9" />
    </svg>
  );
}
