'use client';

import { Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/**
 * An info toast with an optional action. Render it with a new `key` for each message, so
 * the timer starts again. The other types in DESIGN.md can be added when a tool needs them.
 */
export function Toast({
  title,
  message,
  action,
  onDismiss,
  className,
}: {
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void };
  onDismiss: () => void;
  className?: string;
}) {
  const [paused, setPaused] = useState(false);
  const { t } = useLanguage();
  const seconds = action ? 10 : 6;

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDismiss, seconds * 1000);
    return () => clearTimeout(timer);
  }, [paused, seconds, onDismiss]);

  return (
    <div
      role="status"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        'fixed inset-x-5 bottom-5 z-40 flex items-start gap-3 rounded-md bg-surface py-2 pr-2 pl-4 shadow-overlay sm:left-auto sm:w-104',
        className,
      )}
    >
      <Info aria-hidden="true" className="mt-2.5 size-5.5 text-primary" />
      <div className="min-w-0 flex-1 py-2.5">
        <p className="font-semibold wrap-anywhere">{t(title)}</p>
        {message && <p className="text-label text-ink-muted">{t(message)}</p>}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="min-h-touch flex-none cursor-pointer px-2 font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
        >
          {t(action.label)}
        </button>
      )}
      <Button variant="ghost" size="icon" aria-label={t('Dismiss')} onClick={onDismiss}>
        <X aria-hidden="true" />
      </Button>
    </div>
  );
}
