'use client';

import { useRef, type PointerEvent, type ReactNode } from 'react';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';
import { dragFrame, type Frame, type Handle } from './crop';

const handles: readonly { handle: Handle; label: string; className: string; bar: string }[] = [
  { handle: 'nw', label: 'Top left corner', className: 'top-0 left-0 cursor-nwse-resize', bar: 'size-5' }, // prettier-ignore
  { handle: 'n', label: 'Top edge', className: 'top-0 left-1/2 cursor-ns-resize', bar: 'h-3 w-8' },
  { handle: 'ne', label: 'Top right corner', className: 'top-0 left-full cursor-nesw-resize', bar: 'size-5' }, // prettier-ignore
  { handle: 'e', label: 'Right edge', className: 'top-1/2 left-full cursor-ew-resize', bar: 'h-8 w-3' }, // prettier-ignore
  { handle: 'se', label: 'Bottom right corner', className: 'top-full left-full cursor-nwse-resize', bar: 'size-5' }, // prettier-ignore
  { handle: 's', label: 'Bottom edge', className: 'top-full left-1/2 cursor-ns-resize', bar: 'h-3 w-8' }, // prettier-ignore
  { handle: 'sw', label: 'Bottom left corner', className: 'top-full left-0 cursor-nesw-resize', bar: 'size-5' }, // prettier-ignore
  { handle: 'w', label: 'Left edge', className: 'top-1/2 left-0 cursor-ew-resize', bar: 'h-8 w-3' },
];
const arrows: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

interface CropFrameProps {
  frame: Frame;
  ratio?: number;
  min: { width: number; height: number };
  /** During a drag. */
  onChange: (frame: Frame) => void;
  /** When the drag ends. */
  onCommit: (frame: Frame) => void;
}

/** The frame over a picture. It fills its parent, which must be as large as the picture. */
export function CropFrame({ frame, ratio, min, onChange, onCommit }: CropFrameProps) {
  const { t } = useLanguage();
  const grip = { frame, ratio, min, onChange, onCommit };
  const percent = (value: number) => `${value * 100}%`;
  return (
    <div data-crop-area="" className="absolute inset-0">
      {/* Its shadow darkens what will be cut off. */}
      <div className="absolute inset-0 overflow-hidden">
        <div
          className="absolute shadow-[0_0_0_200rem_var(--pt-scrim)]"
          style={{
            left: percent(frame.x),
            top: percent(frame.y),
            width: percent(frame.width),
            height: percent(frame.height),
          }}
        />
      </div>
      <div
        className="absolute"
        style={{
          left: percent(frame.x),
          top: percent(frame.y),
          width: percent(frame.width),
          height: percent(frame.height),
        }}
      >
        <Grip
          {...grip}
          handle="move"
          label={t('Move the frame')}
          className="absolute inset-0 grid cursor-move touch-none grid-cols-3 grid-rows-3 border-2 border-on-footer"
        >
          {Array.from({ length: 9 }, (_, index) => (
            <span
              key={index}
              className={cn(
                'border-on-footer',
                index % 3 < 2 && 'border-r',
                index < 6 && 'border-b',
              )}
            />
          ))}
        </Grip>
        {handles.map(({ handle, label, className, bar }) => (
          <Grip
            {...grip}
            key={handle}
            handle={handle}
            label={t(label)}
            className={cn(
              'absolute flex size-11 -translate-1/2 touch-none items-center justify-center',
              className,
            )}
          >
            <span className={cn('border-2 border-footer bg-on-footer', bar)} />
          </Grip>
        ))}
      </div>
    </div>
  );
}

/** Something to pull, with a pointer or the arrow keys. */
function Grip({
  frame,
  ratio,
  min,
  onChange,
  onCommit,
  handle,
  label,
  className,
  children,
}: CropFrameProps & {
  handle: Handle;
  label: string;
  className: string;
  children: ReactNode;
}) {
  const dragRef = useRef<{ from: Frame; x: number; y: number }>(null);

  function afterDrag(event: PointerEvent<HTMLElement>): Frame | undefined {
    const box = event.currentTarget.closest('[data-crop-area]')?.getBoundingClientRect();
    if (!dragRef.current || !box) return undefined;
    const { from, x, y } = dragRef.current;
    const dx = (event.clientX - x) / box.width;
    const dy = (event.clientY - y) / box.height;
    return dragFrame(from, handle, dx, dy, ratio, min);
  }

  return (
    <button
      type="button"
      aria-label={label}
      className={className}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { from: frame, x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        const next = afterDrag(event);
        if (next) onChange(next);
      }}
      onPointerUp={(event) => {
        const next = afterDrag(event);
        dragRef.current = null;
        if (next) onCommit(next);
      }}
      onPointerCancel={() => {
        if (dragRef.current) onChange(dragRef.current.from);
        dragRef.current = null;
      }}
      onKeyDown={(event) => {
        const arrow = arrows[event.key];
        if (!arrow) return;
        event.preventDefault();
        const step = event.shiftKey ? 0.1 : 0.01;
        onCommit(dragFrame(frame, handle, arrow[0] * step, arrow[1] * step, ratio, min));
      }}
    >
      {children}
    </button>
  );
}
