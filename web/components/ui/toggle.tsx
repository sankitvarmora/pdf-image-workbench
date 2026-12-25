'use client';

import { Check } from 'lucide-react';
import { useId } from 'react';
import { FieldHelp } from '@/components/ui/field-help';
import { Spinner } from '@/components/ui/spinner';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

export function Toggle({
  label,
  help,
  error,
  checked,
  onCheckedChange,
  disabled = false,
  loading = false,
}: {
  label: string;
  help?: string;
  /** Such as "Not saved. Try again." Put `checked` back to its earlier value too. */
  error?: string;
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const id = useId();
  const { t } = useLanguage();
  const helpId = `${id}-help`;
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <label
          htmlFor={id}
          className={cn('block text-label font-semibold', disabled && 'text-disabled-ink')}
        >
          {t(label)}
        </label>
        <FieldHelp id={helpId} help={help} error={error} />
      </div>
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-busy={loading || undefined}
        aria-describedby={error || help ? helpId : undefined}
        disabled={disabled}
        onClick={() => {
          if (!loading) onCheckedChange?.(!checked);
        }}
        className="group flex h-11 flex-none cursor-pointer items-center rounded-sm disabled:cursor-not-allowed aria-busy:cursor-progress"
      >
        <span
          className={cn(
            'flex h-8 w-15 items-center rounded-sm border p-0.75 transition-colors duration-120',
            checked
              ? 'justify-end border-primary bg-primary group-hover:border-primary-hover group-hover:bg-primary-hover group-active:border-primary-active group-active:bg-primary-active'
              : 'border-control bg-surface group-hover:border-ink group-hover:bg-sunken group-active:bg-line',
            error && (checked ? 'border-error bg-error' : 'border-error'),
            disabled &&
              (checked
                ? 'border-control bg-control group-hover:border-control group-hover:bg-control'
                : 'border-line bg-disabled group-hover:border-line group-hover:bg-disabled'),
          )}
        >
          <span
            className={cn(
              'flex size-6 items-center justify-center rounded-sm group-enabled:group-active:w-7.5',
              checked ? 'bg-on-primary text-primary' : 'bg-control text-surface',
            )}
          >
            {loading ? (
              <Spinner className="size-4" />
            ) : (
              checked && <Check aria-hidden="true" className="size-4 stroke-2" />
            )}
          </span>
        </span>
      </button>
    </div>
  );
}
