'use client';

import { Copy, Trash2 } from 'lucide-react';
import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { dragFrame, type Frame, type Handle } from '@/features/edit-image/crop';
import { useLanguage } from '@/lib/i18n/use-language';
import type { PdfDocument } from '@/lib/pdf/read-pdf';
import { cn } from '@/lib/utils';
import { ItemView } from './item-view';
import {
  itemLabel,
  keepsShape,
  resizeItem,
  smallestItem,
  smoothLine,
  toSvgPath,
  type PageItem,
  type Point,
} from './items';
import { PageCanvas } from './page-canvas';

/** What the pointer does on the page: choose items, set a place, pull a box, or draw a line. */
export type PointerMode = 'select' | 'place' | 'box' | 'draw';

/** 44px to press, mostly outside the frame, so they don't cover the item. */
const corners: readonly { handle: Handle; label: string; press: string; square: string }[] = [
  {
    ...{ handle: 'nw', label: 'Top left corner', square: 'right-1 bottom-1' },
    press: 'right-full bottom-full -mr-2.5 -mb-2.5 cursor-nwse-resize',
  },
  {
    ...{ handle: 'ne', label: 'Top right corner', square: 'bottom-1 left-1' },
    press: 'bottom-full left-full -mb-2.5 -ml-2.5 cursor-nesw-resize',
  },
  {
    ...{ handle: 'sw', label: 'Bottom left corner', square: 'top-1 right-1' },
    press: 'top-full right-full -mt-2.5 -mr-2.5 cursor-nesw-resize',
  },
  {
    ...{ handle: 'se', label: 'Bottom right corner', square: 'top-1 left-1' },
    press: 'top-full left-full -mt-2.5 -ml-2.5 cursor-nwse-resize',
  },
];
/** Pixels between an item and its frame. */
const around = (side: number) => Math.max(2, (48 - side) / 2);
const arrows: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

type Drag =
  | { kind: 'item'; item: PageItem; handle: Handle; x: number; y: number }
  | { kind: 'box'; from: Point; to: Point }
  | { kind: 'draw'; points: readonly Point[] };

/** One page with the items on it. */
export function PageStage({
  document,
  page,
  size,
  scale,
  items,
  chosenId,
  mode,
  pen,
  onChoose,
  onChange,
  onCopy,
  onDelete,
  onPlace,
  onBox,
  onDraw,
}: {
  document: PdfDocument;
  page: number;
  /** In points. */
  size: { width: number; height: number };
  /** Pixels on the screen for each point. */
  scale: number;
  items: readonly PageItem[];
  chosenId?: string;
  mode: PointerMode;
  /** For the line that is being drawn. */
  pen: { color: string; thickness: number };
  onChoose: (id: string | undefined) => void;
  onChange: (item: PageItem) => void;
  onCopy: (item: PageItem) => void;
  onDelete: (id: string) => void;
  onPlace: (point: Point) => void;
  onBox: (from: Point, to: Point) => void;
  onDraw: (points: readonly Point[]) => void;
}) {
  const { t } = useLanguage();
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag>(null);
  /** The drag as it is now, to show it. */
  const [shown, setShown] = useState<Drag>();

  const pointOf = (event: MouseEvent): Point => {
    const box = rootRef.current?.getBoundingClientRect();
    const inside = (value: number, max: number) => Math.min(Math.max(value, 0), max);
    return [
      inside((event.clientX - (box?.left ?? 0)) / scale, size.width),
      inside((event.clientY - (box?.top ?? 0)) / scale, size.height),
    ];
  };

  function begin(event: PointerEvent, drag: Drag) {
    // The page follows the pointer, also outside of it and over other items.
    rootRef.current?.setPointerCapture(event.pointerId);
    dragRef.current = drag;
  }

  function pressPage(event: PointerEvent) {
    if (event.button !== 0) return;
    const point = pointOf(event);
    if (mode === 'select') onChoose(undefined);
    else if (mode === 'box' || mode === 'draw') begin(event, mode === 'box' ? { kind: 'box', from: point, to: point } : { kind: 'draw', points: [point] }); // prettier-ignore
  }

  function pressItem(event: PointerEvent, item: PageItem, handle: Handle) {
    if (mode !== 'select' || event.button !== 0) return;
    event.stopPropagation();
    onChoose(item.id);
    begin(event, { kind: 'item', item, handle, x: event.clientX, y: event.clientY });
  }

  function move(event: PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const point = pointOf(event);
    if (drag.kind === 'box') dragRef.current = { ...drag, to: point };
    if (drag.kind === 'draw') dragRef.current = { ...drag, points: [...drag.points, point] };
    if (drag.kind === 'item') {
      const dx = (event.clientX - drag.x) / scale;
      const dy = (event.clientY - drag.y) / scale;
      const item = moved(drag.item, drag.handle, dx, dy);
      return setShown({ ...drag, item });
    }
    setShown(dragRef.current ?? undefined);
  }

  function end() {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag?.kind === 'item' && shown?.kind === 'item') onChange(shown.item);
    if (drag?.kind === 'box') onBox(drag.from, drag.to);
    if (drag?.kind === 'draw') onDraw(drag.points);
    setShown(undefined);
  }

  function cancel() {
    dragRef.current = null;
    setShown(undefined);
  }

  /** The item after a corner was pulled, or after it was moved. It stays on the page. */
  function moved(item: PageItem, handle: Handle, dx: number, dy: number): PageItem {
    const { width, height } = size;
    const frame: Frame = {
      x: item.x / width,
      y: item.y / height,
      width: item.width / width,
      height: item.height / height,
    };
    const ratio = keepsShape(item) ? frame.width / frame.height : undefined;
    const min = { width: smallestItem / width, height: smallestItem / height };
    const next = dragFrame(frame, handle, dx / width, dy / height, ratio, min);
    return resizeItem(item, {
      x: next.x * width,
      y: next.y * height,
      width: next.width * width,
      height: next.height * height,
    });
  }

  function pressKey(event: KeyboardEvent, item: PageItem, handle: Handle) {
    const arrow = arrows[event.key];
    if (arrow) {
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? 20 : 2;
      onChange(moved(item, handle, arrow[0] * step, arrow[1] * step));
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      onDelete(item.id);
    }
  }

  const box = (frame: Frame) => ({
    left: frame.x * scale,
    top: frame.y * scale,
    width: frame.width * scale,
    height: frame.height * scale,
  });

  return (
    <div
      ref={rootRef}
      data-page=""
      className={cn(
        'relative mx-auto flex-none shadow-overlay',
        mode !== 'select' && 'cursor-crosshair',
        // Otherwise a finger scrolls the page.
        (mode === 'box' || mode === 'draw') && 'touch-none',
      )}
      style={{ width: size.width * scale, height: size.height * scale }}
      onPointerDown={pressPage}
      // Not on pointerdown, because the browser moves the focus after that, away from the new text.
      onClick={(event) => {
        if (mode === 'place') onPlace(pointOf(event));
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={cancel}
    >
      <PageCanvas document={document} page={page} scale={scale} />
      {items.map((stored) => {
        const item = shown?.kind === 'item' && shown.item.id === stored.id ? shown.item : stored;
        const isChosen = stored.id === chosenId;
        return (
          <div
            key={item.id}
            className={cn(
              'absolute',
              item.type === 'marker' && !isChosen && 'mix-blend-multiply',
              mode !== 'select' && 'pointer-events-none',
            )}
            style={box(item)}
          >
            <button
              type="button"
              aria-label={
                item.type === 'text' && item.text.trim() ? itemLabel(item) : t(itemLabel(item))
              }
              aria-pressed={isChosen}
              onFocus={() => mode === 'select' && onChoose(item.id)}
              onPointerDown={(event) => pressItem(event, stored, 'move')}
              onKeyDown={(event) => pressKey(event, stored, 'move')}
              className="block size-full cursor-move touch-none text-left"
            >
              <ItemView item={item} scale={scale} />
            </button>
            {isChosen && (
              <div
                className="pointer-events-none absolute *:pointer-events-auto"
                // Around a small item, so the corners don't cover it.
                style={{
                  inset: `${-around(item.height * scale)}px ${-around(item.width * scale)}px`,
                }}
              >
                <span className="pointer-events-none! absolute inset-0 border-2 border-drag" />
                {corners.map(({ handle, label, press, square }) => (
                  <button
                    key={handle}
                    type="button"
                    aria-label={t(label)}
                    onPointerDown={(event) => pressItem(event, stored, handle)}
                    onKeyDown={(event) => pressKey(event, stored, handle)}
                    className={cn('absolute size-11 touch-none', press)}
                  >
                    <span
                      className={cn(
                        'absolute size-3 border-2 border-drag',
                        square,
                        handle === 'se' ? 'bg-drag' : 'bg-on-drag',
                      )}
                    />
                  </button>
                ))}
                <div
                  className={cn(
                    'absolute left-1/2 z-10 flex -translate-x-1/2 rounded-md border border-ink bg-surface',
                    item.y * scale > 100 ? 'bottom-full mb-9' : 'top-full mt-9',
                  )}
                  onPointerDown={(event) => event.stopPropagation()}
                >
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Copy')}
                    onClick={() => onCopy(stored)}
                  >
                    <Copy aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Delete')}
                    onClick={() => onDelete(stored.id)}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      {shown?.kind === 'box' && (
        <span
          className="pointer-events-none absolute border-2 border-dashed border-drag"
          style={box(boxOf(shown.from, shown.to))}
        />
      )}
      {shown?.kind === 'draw' && (
        <svg
          viewBox={`0 0 ${size.width} ${size.height}`}
          className="pointer-events-none absolute inset-0 size-full"
        >
          <path
            d={toSvgPath(smoothLine(shown.points))}
            fill="none"
            stroke={pen.color}
            strokeWidth={pen.thickness}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </div>
  );
}

export const boxOf = (from: Point, to: Point): Frame => ({
  x: Math.min(from[0], to[0]),
  y: Math.min(from[1], to[1]),
  width: Math.abs(to[0] - from[0]),
  height: Math.abs(to[1] - from[1]),
});
