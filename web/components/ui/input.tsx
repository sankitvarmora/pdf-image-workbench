'use client';

import { useId, type ComponentProps } from 'react';
import { fieldClasses, fieldDisabledClasses, fieldErrorClasses } from '@/components/ui/field';
import { FieldHelp } from '@/components/ui/field-help';
import { Spinner } from '@/components/ui/spinner';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

type InputProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string;
  help?: string;
  error?: string;
  /** Fixed text at the end of the field, such as ".pdf". */
  suffix?: string;
  /** Shows a spinner. Use `help` to say what is being checked. */
  loading?: boolean;
};

export function Input({
  label,
  help,
  error,
  suffix,
  loading = false,
  disabled,
  className,
  ...props
}: InputProps) {
  const id = useId();
  const { t } = useLanguage();
  const helpId = `${id}-help`;
  return (
    <div className={cn('space-y-2', className)}>
      <label htmlFor={id} className="block text-label font-semibold">
        {t(label)}
      </label>
      <div
        className={cn(
          fieldClasses,
          'focus-within:border-primary focus-within:inset-ring-primary',
          error && fieldErrorClasses,
          disabled && fieldDisabledClasses,
        )}
      >
        <input
          {...props}
          id={id}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-busy={loading || undefined}
          aria-describedby={error || help ? helpId : undefined}
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-muted disabled:cursor-not-allowed"
        />
        {suffix && <span className="text-ink-muted">{suffix}</span>}
        {loading && <Spinner />}
      </div>
      <FieldHelp id={helpId} help={help} error={error} />
    </div>
  );
}
