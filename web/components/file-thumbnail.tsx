'use client';

import { FileX, GripVertical, ImageOff, Lock, X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

export type FileThumbnailState = 'default' | 'dragging' | 'disabled' | 'loading' | 'error';

interface FileThumbnailProps {
  name: string;
  /** Such as "12 pages, 8.4 MB". Loading, dragging, disabled and error replace it. */
  details: string;
  state?: FileThumbnailState;
  /** Shown in the error state in place of "Can't be read". */
  errorLabel?: string;
  /** Picks the icon for the error state. */
  kind?: 'pdf' | 'image';
  /** Place in the list, shown between the handle and the remove button. */
  position?: number;
  /** The preview, usually an image or canvas up to 150px tall. */
  children?: ReactNode;
  /** Pointer and keyboard props from the sortable list. Without them there is no handle. */
  handleProps?: ComponentProps<'button'>;
  onRemove?: () => void;
}

const stateDetails: Partial<Record<FileThumbnailState, string>> = {
  dragging: 'Moving',
  disabled: 'Locked',
  loading: 'Reading',
  error: "Can't be read",
};

export function FileThumbnail({
  name,
  details,
  state = 'default',
  errorLabel,
  kind = 'pdf',
  position,
  children,
  handleProps,
  onRemove,
}: FileThumbnailProps) {
  const { t } = useLanguage();
  const disabled = state === 'disabled';
  const dragging = state === 'dragging';
  const ErrorIcon = kind === 'pdf' ? FileX : ImageOff;

  return (
    <article
      aria-label={name}
      aria-busy={state === 'loading' || undefined}
      className={cn(
        'group flex min-w-0 flex-col rounded-md border border-line bg-surface text-ink-muted inset-ring inset-ring-transparent transition-colors duration-120',
        disabled ? 'bg-disabled text-disabled-ink' : 'hover:border-ink hover:text-ink',
        dragging &&
          '-rotate-3 border-transparent shadow-drag hover:border-transparent motion-reduce:rotate-0',
        state === 'error' && 'border-error inset-ring-error hover:border-error',
      )}
    >
      <div className="grid h-13 grid-cols-[2.75rem_1fr_2.75rem] items-center px-1">
        {disabled ? (
          <span className="flex size-11 items-center justify-center">
            <Lock aria-hidden="true" className="size-5" />
          </span>
        ) : handleProps ? (
          <button
            type="button"
            aria-label={t(`Move ${name}`)}
            {...handleProps}
            className={cn(
              'flex size-11 cursor-grab touch-none items-center justify-center rounded-sm hover:bg-sunken',
              dragging && 'cursor-grabbing bg-line text-primary hover:bg-line',
              handleProps.className,
            )}
          >
            <GripVertical aria-hidden="true" className="size-5" />
          </button>
        ) : (
          <span />
        )}
        <span className={cn('heading text-center text-h4', !disabled && 'text-ink')}>
          {position}
        </span>
        {onRemove && !disabled && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t(`Remove ${name}`)}
            onClick={onRemove}
            className="text-current hover:text-error"
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <div
        className={cn(
          'flex h-37.5 items-center justify-center overflow-hidden px-4',
          disabled && 'opacity-40',
        )}
      >
        {state === 'loading' ? (
          <Spinner className="size-7 text-primary" />
        ) : state === 'error' ? (
          <ErrorIcon aria-hidden="true" className="size-13 stroke-[1.25] text-error" />
        ) : (
          children
        )}
      </div>
      <div className="mt-3.5 border-t border-line px-3.5 py-3">
        <p
          title={name}
          className={cn('truncate text-label font-semibold', !disabled && 'text-ink')}
        >
          {name}
        </p>
        <p
          role={state === 'error' ? 'alert' : undefined}
          className={cn(
            'text-small',
            !disabled && 'text-ink-muted',
            state === 'error' && 'font-semibold text-error',
          )}
        >
          {t((state === 'error' && errorLabel) || (stateDetails[state] ?? details))}
        </p>
      </div>
    </article>
  );
}

/** Marks where a dragged thumbnail will land. */
export function FileThumbnailSlot() {
  const { t } = useLanguage();
  return (
    <div className="flex h-full min-h-70 items-center justify-center rounded-md border-2 border-dashed border-primary bg-primary-tint font-semibold text-primary">
      {t('Drop here')}
    </div>
  );
}
