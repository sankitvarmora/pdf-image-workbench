'use client';

import { useId } from 'react';
import { useLanguage } from '@/lib/i18n/use-language';

/** A native range field, see DESIGN.md. `onCommit` runs once, when the person lets go. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
}) {
  const id = useId();
  const { t } = useLanguage();
  return (
    <div>
      <div className="flex justify-between gap-4 text-label font-semibold">
        <label htmlFor={id}>{t(label)}</label>
        <output htmlFor={id}>{value}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        onBlur={onCommit}
        // The filled part of the track.
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        className="slider"
      />
    </div>
  );
}
