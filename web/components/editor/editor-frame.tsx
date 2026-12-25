'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/**
 * The layout of an editor: tools and the main button on top, then the pages, the canvas and the
 * settings side by side. Below 1024px they stack, and the main button sticks to the bottom.
 */
export function EditorFrame({
  tools,
  action,
  note,
  pages,
  side,
  children,
}: {
  /** `EditorTool` buttons. */
  tools?: ReactNode;
  action: ReactNode;
  /** Why the main button is off. */
  note?: string;
  /** A list of pages on the left. Only from 1024px up, so there must be another way to a page. */
  pages?: ReactNode;
  side?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col">
      <div className="z-20 border-b border-line bg-surface lg:sticky lg:top-0">
        <div className="mx-auto flex max-w-page items-center gap-4 px-3 py-2 md:px-6 lg:px-14">
          <div role="toolbar" className="flex min-w-0 flex-1 overflow-x-auto">
            {tools}
          </div>
          <div className="flex items-center gap-4 max-lg:hidden">
            <p className="max-w-60 text-right text-small text-ink-muted">{t(note)}</p>
            {action}
          </div>
        </div>
      </div>
      <div
        className={cn(
          'grid flex-1 lg:min-h-160',
          pages && side && 'lg:grid-cols-[10.75rem_minmax(0,1fr)_18.5rem]',
          !pages && side && 'lg:grid-cols-[minmax(0,1fr)_18.5rem]',
        )}
      >
        {pages && (
          <div className="border-r border-line bg-surface max-lg:hidden">
            <div className="sticky top-19 max-h-[calc(100dvh-4.75rem)] overflow-y-auto p-3">
              {pages}
            </div>
          </div>
        )}
        <div className="min-w-0 bg-sunken">{children}</div>
        {side && (
          <div className="border-line bg-surface max-lg:border-t lg:border-l">
            <div className="space-y-6 p-5 md:px-8 lg:sticky lg:top-19 lg:max-h-[calc(100dvh-4.75rem)] lg:overflow-y-auto lg:p-6">
              {side}
            </div>
          </div>
        )}
      </div>
      <div className="sticky bottom-0 z-20 border-t border-ink bg-surface px-5 py-3 md:px-8 lg:hidden">
        <div className="*:w-full">{action}</div>
        <p role="status" className="text-small text-ink-muted not-empty:mt-2">
          {t(note)}
        </p>
      </div>
    </div>
  );
}

/** A button in the row of tools: an icon over its name. */
export function EditorTool({
  icon: Icon,
  label,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  /** Set for a tool that stays chosen. Leave out for one that acts at once. */
  active?: boolean;
  disabled?: boolean;
  /** `byKeyboard` is true when it was pressed with a key, so there is no pointer to draw with. */
  onClick: (byKeyboard: boolean) => void;
}) {
  const { t } = useLanguage();
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={(event) => onClick(event.detail === 0)}
      className={cn(
        'flex min-h-14 min-w-18 flex-none cursor-pointer flex-col items-center justify-center gap-1 rounded-sm px-2.5 text-label font-semibold whitespace-nowrap transition-colors duration-120 disabled:cursor-not-allowed disabled:text-disabled-ink',
        active ? 'bg-primary text-on-primary' : 'enabled:hover:bg-sunken enabled:active:bg-line',
      )}
    >
      <Icon aria-hidden="true" className="size-6" />
      {t(label)}
    </button>
  );
}
