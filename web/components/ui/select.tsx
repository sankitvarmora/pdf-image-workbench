'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import { useId } from 'react';
import { fieldClasses, fieldDisabledClasses, fieldErrorClasses } from '@/components/ui/field';
import { FieldHelp } from '@/components/ui/field-help';
import { Spinner } from '@/components/ui/spinner';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  label,
  options,
  value,
  onValueChange,
  placeholder,
  help,
  error,
  disabled = false,
  loadingLabel,
}: {
  label: string;
  options: readonly SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  help?: string;
  error?: string;
  disabled?: boolean;
  /** While set, the trigger shows it with a spinner, such as "Loading sizes". */
  loadingLabel?: string;
}) {
  const id = useId();
  const { t } = useLanguage();
  const helpId = `${id}-help`;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-label font-semibold">
        {t(label)}
      </label>
      <SelectPrimitive.Root
        value={value}
        onValueChange={onValueChange}
        disabled={disabled || loadingLabel !== undefined}
      >
        <SelectPrimitive.Trigger
          id={id}
          aria-invalid={error ? true : undefined}
          aria-busy={loadingLabel !== undefined || undefined}
          aria-describedby={error || help ? helpId : undefined}
          className={cn(
            fieldClasses,
            'group cursor-pointer justify-between text-left outline-none focus-visible:border-primary focus-visible:inset-ring-primary data-[state=open]:border-primary data-[state=open]:inset-ring-primary',
            error && fieldErrorClasses,
            disabled && fieldDisabledClasses,
            loadingLabel !== undefined && 'cursor-progress',
          )}
        >
          <span className="truncate">
            {t(loadingLabel) ?? <SelectPrimitive.Value placeholder={t(placeholder)} />}
          </span>
          {loadingLabel === undefined ? (
            <ChevronDown aria-hidden="true" className="size-5 group-data-[state=open]:rotate-180" />
          ) : (
            <Spinner />
          )}
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={8}
            className="z-50 max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) overflow-hidden rounded-md bg-surface text-ink shadow-overlay"
          >
            <SelectPrimitive.Viewport>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="flex min-h-touch cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-body outline-none data-highlighted:bg-sunken data-[state=checked]:bg-primary-tint data-[state=checked]:font-semibold"
                >
                  <SelectPrimitive.ItemText>{t(option.label)}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <Check aria-hidden="true" className="size-5 stroke-2" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
      <FieldHelp id={helpId} help={help} error={error} />
    </div>
  );
}
