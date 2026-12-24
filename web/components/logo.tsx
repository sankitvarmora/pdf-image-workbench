import { siteName } from '@/lib/site';
import { cn } from '@/lib/utils';

export function Logo({ onFooter = false }: { onFooter?: boolean }) {
  const outline = onFooter ? 'fill-on-footer' : 'fill-ink';
  return (
    <span className={cn('flex items-center gap-3', onFooter ? 'text-on-footer' : 'text-ink')}>
      <svg viewBox="0 0 30 29" className="h-7.25 w-7.5 flex-none" aria-hidden="true">
        <path className={outline} d="M5 0h20v15h5v14H0V15h5z" />
        <path className={onFooter ? 'fill-drag' : 'fill-marker'} d="M7 2h16v13H7z" />
        <path
          className={onFooter ? 'fill-on-drag' : 'fill-on-marker'}
          d="M10 5h10v2H10zM10 9h10v2H10z"
        />
      </svg>
      <span className="heading text-h4">{siteName}</span>
    </span>
  );
}
