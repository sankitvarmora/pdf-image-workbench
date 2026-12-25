'use client';

import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/** Colors to choose from. They are part of the person's file, so they aren't tokens. */
export function Swatches({
  label,
  colors,
  value,
  onPick,
}: {
  label: string;
  colors: readonly { name: string; value: string }[];
  value: string;
  onPick: (value: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div>
      <p className="mb-1 text-label font-semibold">{t(label)}</p>
      <div role="group" aria-label={t(label)} className="-ml-1.5 flex flex-wrap">
        {colors.map((color) => (
          <button
            key={color.value}
            type="button"
            aria-label={t(color.name)}
            title={t(color.name)}
            aria-pressed={color.value === value}
            onClick={() => onPick(color.value)}
            className="group flex size-11 cursor-pointer items-center justify-center rounded-sm"
          >
            <span
              className={cn(
                'size-8 rounded-md border-3 p-0.5',
                color.value === value
                  ? 'border-primary'
                  : 'border-transparent group-hover:border-control',
              )}
            >
              <span
                className="block size-full rounded-sm border border-control"
                style={{ backgroundColor: color.value }}
              />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
