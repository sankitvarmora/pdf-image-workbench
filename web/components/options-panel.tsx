'use client';

import { ChevronUp, SlidersHorizontal } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/**
 * A tool's settings with its main button. A card beside the files from 1024px up.
 * Below that, a bar that sticks to the bottom of the screen and opens upwards, so place
 * it last in the tool's layout. The bar cancels the page's side padding to reach both edges.
 */
export function OptionsPanel({
  title = 'Options',
  summary,
  action,
  note,
  children,
}: {
  title?: string;
  /** The current settings in a few words, shown on the closed phone bar. */
  summary?: string;
  /** The main button. Give it `size="lg"` and `className="w-full"`. */
  action: ReactNode;
  /** Shown under the button, such as why it is disabled. */
  note?: string;
  /** The fields. Leave out for a tool with no settings, and only the button shows. */
  children?: ReactNode;
}) {
  const id = useId();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="border-line bg-surface max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:-mx-5 max-lg:border-t max-lg:border-ink max-lg:px-5 max-lg:pt-2 max-lg:pb-4 md:max-lg:-mx-8 md:max-lg:px-8 lg:rounded-md lg:border lg:p-7"
    >
      {children ? (
        <>
          <h2 id={`${id}-title`} className="text-title max-lg:sr-only">
            {t(title)}
          </h2>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`${id}-options`}
            onClick={() => setOpen(!open)}
            className="flex min-h-13 w-full cursor-pointer items-center gap-3 text-left lg:hidden"
          >
            <SlidersHorizontal aria-hidden="true" className="size-6 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{t(title)}</span>
              <span className="block truncate text-small text-ink-muted">{t(summary)}</span>
            </span>
            <ChevronUp aria-hidden="true" className={cn('size-6', open && 'rotate-180')} />
          </button>
          <div
            id={`${id}-options`}
            className={cn(
              'space-y-6 max-lg:max-h-[50dvh] max-lg:overflow-y-auto max-lg:py-4 lg:mt-6',
              !open && 'max-lg:hidden',
            )}
          >
            {children}
          </div>
        </>
      ) : (
        <h2 id={`${id}-title`} className="sr-only">
          {t(title)}
        </h2>
      )}
      <div className={cn('max-lg:mt-1', children && 'lg:mt-6 lg:border-t lg:border-line lg:pt-6')}>
        {action}
        <p role="status" className="text-small text-ink-muted not-empty:mt-3">
          {t(note)}
        </p>
      </div>
    </section>
  );
}
