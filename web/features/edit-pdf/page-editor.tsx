'use client';

import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Highlighter,
  Image as ImageIcon,
  Minus,
  MousePointer2,
  Pencil,
  Signature as SignatureIcon,
  Square,
  Type,
  UserRound,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { EditorFrame, EditorTool } from '@/components/editor/editor-frame';
import { PageImage } from '@/components/editor/page-image';
import type { EditorProps } from '@/components/tool-page/tool-page';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Spinner } from '@/components/ui/spinner';
import { Swatches } from '@/components/ui/swatches';
import { useLanguage } from '@/lib/i18n/use-language';
import { imageAccept } from '@/lib/image/formats';
import { usePageImages } from '@/lib/pdf/use-page-images';
import { ToolError } from '@/lib/tool-job';
import { cn } from '@/lib/utils';
import {
  inkColors,
  inkFrom,
  itemLabel,
  markerColors,
  maxTextSize,
  measureText,
  minTextSize,
  tickStrokes,
  type InkItem,
  type NewItem,
  type PageItem,
  type PageItems,
  type Point,
  type ShapeItem,
} from './items';
import { useOpenPdf, usePageSize } from './page-canvas';
import { boxOf, PageStage, type PointerMode } from './page-stage';
import { readyPicture } from './pictures';
import { SignatureModal, type Signature } from './signature-modal';

type ToolName =
  | 'select'
  | 'text'
  | 'marker'
  | 'draw'
  | ShapeItem['shape']
  | 'image'
  | 'signature'
  | 'initials'
  | 'name'
  | 'date'
  | 'tick';

const toolButtons: Record<ToolName, { icon: LucideIcon; label: string; mode: PointerMode }> = {
  select: { icon: MousePointer2, label: 'Select', mode: 'select' },
  text: { icon: Type, label: 'Text', mode: 'place' },
  marker: { icon: Highlighter, label: 'Highlight', mode: 'box' },
  draw: { icon: Pencil, label: 'Draw', mode: 'draw' },
  rectangle: { icon: Square, label: 'Rectangle', mode: 'box' },
  ellipse: { icon: Circle, label: 'Ellipse', mode: 'box' },
  line: { icon: Minus, label: 'Line', mode: 'box' },
  arrow: { icon: ArrowUpRight, label: 'Arrow', mode: 'box' },
  image: { icon: ImageIcon, label: 'Image', mode: 'select' },
  signature: { icon: SignatureIcon, label: 'Signature', mode: 'select' },
  initials: { icon: Type, label: 'Initials', mode: 'select' },
  name: { icon: UserRound, label: 'Name', mode: 'place' },
  date: { icon: CalendarDays, label: 'Date', mode: 'place' },
  tick: { icon: Check, label: 'Tick', mode: 'place' },
};
const editTools: readonly ToolName[] = [
  ...(['select', 'text', 'marker', 'draw', 'rectangle', 'ellipse', 'line', 'arrow'] as const),
  ...(['image', 'signature'] as const),
];
const signTools: readonly ToolName[] = [
  'select',
  'signature',
  'initials',
  'name',
  'date',
  'text',
  'tick',
];

const zooms = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
/** Twice as wide as on the page, so it's sharp. */
const thumbnailWidth = 220;
const widthOfSignature = 150;

export const PdfEditor = (props: EditorProps<PageItems>) => <Editor {...props} tools={editTools} />;
export const PdfSigner = (props: EditorProps<PageItems>) => (
  <Editor {...props} tools={signTools} isSigning />
);

function Editor({
  file,
  pages: pageCount = 1,
  value,
  onChange,
  onAdjust,
  action,
  note,
  tools,
  isSigning = false,
}: EditorProps<PageItems> & { tools: readonly ToolName[]; isSigning?: boolean }) {
  const { t, language } = useLanguage();
  const { document: pdf, failed } = useOpenPdf(file);
  const images = usePageImages(file, thumbnailWidth);
  const [page, setPage] = useState(0);
  const size = usePageSize(pdf, page);
  const [zoom, setZoom] = useState(1);
  const [areaRef, areaWidth] = useWidth();
  const [tool, setTool] = useState<ToolName>('select');
  const [chosenId, setChosenId] = useState<string>();
  /** The item that is being typed or moved with a slider. All of it is one step to undo. */
  const adjusting = useRef<string>(undefined);
  const [style, setStyle] = useState({
    color: inkColors[isSigning ? 0 : 1].value,
    marker: markerColors[0].value,
    thickness: 2,
    size: 14,
  });
  const [signatures, setSignatures] = useState<readonly { of: string; signature: Signature }[]>([]);
  const [making, setMaking] = useState<'signature' | 'initials'>();
  const [problem, setProblem] = useState<string>();
  const imageRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const nextId = useRef(value.items.length);

  const { mode } = toolButtons[tool];
  // At 100%, the page is as wide as there is room for, up to its size on paper.
  const fit = size ? Math.min(1.35, Math.max(200, areaWidth - 32) / size.width) : 1;
  const scale = fit * zoom;
  const onPage = value.items.filter((item) => item.page === page);
  const chosen = onPage.find((item) => item.id === chosenId);

  // A new text can be typed at once.
  const isText = chosen?.type === 'text';
  useEffect(() => {
    if (isText && !textRef.current?.value) textRef.current?.focus();
  }, [isText, chosenId]);

  function save(next: readonly PageItem[]) {
    adjusting.current = undefined;
    onChange({ items: next });
  }

  function add(item: NewItem) {
    // Undo can bring back older items, so look for a number that is free.
    do nextId.current += 1;
    while (value.items.some(({ id }) => id === `item-${nextId.current}`));
    const added = { ...item, id: `item-${nextId.current}` } as PageItem;
    save([...value.items, added]);
    setChosenId(added.id);
    return added;
  }

  const replace = (item: PageItem) =>
    save(value.items.map((old) => (old.id === item.id ? item : old)));

  const removeItem = (id: string) => {
    setChosenId(undefined);
    save(value.items.filter((item) => item.id !== id));
  };

  /** What changes next is a new step to undo. */
  const finishAdjust = () => {
    adjusting.current = undefined;
  };

  function adjust(item: PageItem) {
    if (adjusting.current !== item.id) {
      replace(item);
      adjusting.current = item.id;
      return;
    }
    onAdjust({ items: value.items.map((old) => (old.id === item.id ? item : old)) });
  }

  function pickTool(next: ToolName, byKeyboard: boolean) {
    finishAdjust();
    setProblem(undefined);
    if (next === 'image') return imageRef.current?.click();
    if (next === 'signature' || next === 'initials') {
      const known = signatures.findLast((item) => item.of === next);
      return known ? putSignature(known.signature, next) : setMaking(next);
    }
    if (next !== 'select' && next !== 'draw' && byKeyboard && size) {
      // Without a pointer, it starts in the middle. The arrow keys move it.
      const [x, y] = [size.width / 2, size.height / 2];
      if (toolButtons[next].mode === 'place') placeItem([x - 40, y - 10], next);
      else addBox([x - 60, y - 20], [x + 60, y + 20], next);
      return;
    }
    if (next !== 'select') setChosenId(undefined);
    setTool(next);
  }

  function placeItem([x, y]: Point, placed = tool) {
    setTool('select');
    if (placed === 'tick') {
      const frame = { x: x - 7, y: y - 7, width: 14, height: 14 };
      return add({
        ...{ type: 'ink', label: 'Tick', page, strokes: tickStrokes },
        ...{ color: style.color, thickness: style.thickness, ...frame },
      });
    }
    const text =
      placed === 'date' ? new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN') : '';
    const added = add({
      ...{ type: 'text', page, text, size: style.size, color: style.color, x },
      // The pointer is where the middle of the line will be.
      ...{ y: Math.max(0, y - style.size * 0.6), ...measureText(text, style.size) },
    });
    // What is typed now belongs to the same step.
    if (!text) adjusting.current = added.id;
  }

  function addBox(from: Point, to: Point, kind = tool) {
    const frame = boxOf(from, to);
    if (Math.max(frame.width, frame.height) < 4) return;
    setTool('select');
    if (kind === 'marker') {
      return add({ type: 'marker', page, color: style.marker, ...frame });
    }
    if (kind !== 'rectangle' && kind !== 'ellipse' && kind !== 'line' && kind !== 'arrow') return;
    add({
      ...{ type: 'shape', shape: kind, page, color: style.color, thickness: style.thickness },
      ...{ ...frame, width: Math.max(1, frame.width), height: Math.max(1, frame.height) },
      ...{ flipX: to[0] < from[0], flipY: to[1] < from[1] },
    });
  }

  function addDrawing(points: readonly Point[]) {
    const { frame, strokes } = inkFrom([points]);
    add({
      ...{ type: 'ink', label: 'Drawing', page, strokes },
      ...{ color: style.color, thickness: style.thickness, ...frame },
    });
    // Ready for the next line.
    setChosenId(undefined);
  }

  /** Puts something in the middle of the page, never larger than most of it. */
  function middle(width: number, height: number, wanted: number) {
    const paper = size ?? { width: 595, height: 842 };
    const share = Math.min(
      wanted / width,
      (paper.width * 0.8) / width,
      (paper.height * 0.5) / height,
    );
    const [w, h] = [width * share, height * share];
    return { x: (paper.width - w) / 2, y: (paper.height - h) / 2, width: w, height: h };
  }

  async function addImage(picked: File) {
    try {
      const { picture, width, height } = await readyPicture(picked);
      setTool('select');
      add({ type: 'picture', label: 'Picture', page, picture, ...middle(width, height, 240) });
    } catch (error) {
      setProblem(error instanceof ToolError ? error.message : 'This picture can’t be opened.');
    }
  }

  function putSignature(signature: Signature, of: 'signature' | 'initials') {
    setTool('select');
    const label = of === 'signature' ? 'Signature' : 'Initials';
    const wanted = of === 'signature' ? widthOfSignature : widthOfSignature / 2;
    const frame = middle(signature.width, signature.height, wanted);
    if (signature.kind === 'picture') {
      return add({ type: 'picture', label, page, picture: signature.picture, ...frame });
    }
    const { strokes, color } = signature;
    add({ type: 'ink', label, page, strokes, color, thickness: 1.6, ...frame });
  }

  function goTo(next: number) {
    finishAdjust();
    setChosenId(undefined);
    setPage(next);
  }

  const zoomBy = (step: number) => {
    const next = zooms[zooms.indexOf(zoom) + step];
    if (next) setZoom(next);
  };

  const side = (
    <>
      {problem && (
        <p role="alert" className="font-semibold text-error">
          {t(problem)}
        </p>
      )}
      {chosen ? (
        <ItemFields
          key={chosen.id}
          item={chosen}
          textRef={textRef}
          onAdjust={adjust}
          onDone={finishAdjust}
          onChange={(item) => {
            replace(item);
            // The next one starts with the same look.
            if (item.type === 'marker') setStyle({ ...style, marker: item.color });
            else if (item.type !== 'picture') setStyle({ ...style, color: item.color });
          }}
        />
      ) : (
        <Hint tool={tool} isSigning={isSigning} />
      )}
      {mode !== 'select' && !chosen && (
        <Swatches
          label="Color"
          colors={tool === 'marker' ? markerColors : inkColors}
          value={tool === 'marker' ? style.marker : style.color}
          onPick={(color) =>
            setStyle({ ...style, ...(tool === 'marker' ? { marker: color } : { color }) })
          }
        />
      )}
      {signatures.length > 0 && (
        <Button
          variant="secondary"
          className="w-full"
          onClick={() => setMaking(signatures.at(-1)?.of === 'initials' ? 'initials' : 'signature')}
        >
          <SignatureIcon aria-hidden="true" />
          {t('New signature')}
        </Button>
      )}
      {onPage.length > 0 && (
        <div className="border-t border-line pt-6">
          <h2 className="mb-2 text-title">{t('Added to this page')}</h2>
          <ul>
            {onPage.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === chosenId}
                  onClick={() => {
                    setTool('select');
                    setChosenId(item.id);
                  }}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-sm px-2.5 text-left',
                    item.id === chosenId ? 'bg-primary-tint' : 'hover:bg-sunken',
                  )}
                >
                  <span
                    className="size-4 flex-none rounded-sm border border-control"
                    style={'color' in item ? { backgroundColor: item.color } : undefined}
                  />
                  <span className="truncate">
                    {item.type === 'text' && item.text.trim()
                      ? itemLabel(item)
                      : t(itemLabel(item))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {isSigning && (
        <p className="rounded-md border border-line bg-page p-4 text-label">
          {t('This adds a picture of your signature. It isn’t a certified digital signature.')}
        </p>
      )}
    </>
  );

  return (
    <EditorFrame
      action={action}
      note={note}
      side={side}
      tools={tools.map((name) => (
        <EditorTool
          key={name}
          icon={toolButtons[name].icon}
          label={toolButtons[name].label}
          active={['image', 'signature', 'initials'].includes(name) ? undefined : name === tool}
          onClick={(byKeyboard) => pickTool(name, byKeyboard)}
        />
      ))}
      pages={
        <ul className="space-y-2">
          {Array.from({ length: pageCount }, (_, index) => {
            const added = value.items.filter((item) => item.page === index).length;
            return (
              <li key={index}>
                <button
                  type="button"
                  aria-current={index === page ? 'page' : undefined}
                  onClick={() => goTo(index)}
                  className={cn(
                    'flex w-full cursor-pointer flex-col items-center gap-2 rounded-sm p-2 text-label font-semibold',
                    index === page ? 'bg-primary-tint' : 'hover:bg-sunken',
                  )}
                >
                  <PageImage images={images} index={index} className="h-33 w-full" />
                  <span className="sr-only">{t('Page')}</span>
                  {added > 0 ? t(`${index + 1}, ${added} added`) : index + 1}
                </button>
              </li>
            );
          })}
        </ul>
      }
    >
      <div ref={areaRef} className="lg:min-h-160">
        <div className="flex min-h-[60dvh] flex-col overflow-auto p-4 pb-10 lg:h-[calc(100dvh-9rem)] lg:min-h-144 lg:pt-8">
          {failed && (
            <p role="alert" className="m-auto">
              {t('This PDF can’t be shown. Open another one.')}
            </p>
          )}
          {!failed && !(pdf && size) && <Spinner className="m-auto size-8 text-primary" />}
          {pdf && size && areaWidth > 0 && (
            <PageStage
              key={page}
              document={pdf}
              page={page}
              size={size}
              scale={scale}
              items={onPage}
              chosenId={chosen?.id}
              mode={mode}
              pen={style}
              onChoose={(id) => {
                finishAdjust();
                setChosenId(id);
              }}
              onChange={replace}
              onCopy={(item) => add({ ...item, x: item.x + 12, y: item.y + 12 })}
              onDelete={removeItem}
              onPlace={(point) => placeItem(point)}
              onBox={(from, to) => addBox(from, to)}
              onDraw={addDrawing}
            />
          )}
        </div>
        <div className="flex justify-center pb-3">
          <div className="flex items-center rounded-md border border-ink bg-surface font-semibold">
            <IconButton
              icon={ChevronLeft}
              label="Previous page"
              disabled={page === 0}
              onClick={() => goTo(page - 1)}
            />
            <span role="status" className="px-1 whitespace-nowrap">
              {t(`Page ${page + 1} of ${pageCount}`)}
            </span>
            <IconButton
              icon={ChevronRight}
              label="Next page"
              disabled={page === pageCount - 1}
              onClick={() => goTo(page + 1)}
            />
            <span className="h-11 border-l border-line" />
            <IconButton
              icon={ZoomOut}
              label="Zoom out"
              disabled={zoom === zooms[0]}
              onClick={() => zoomBy(-1)}
            />
            <span className="w-13 text-center">{Math.round(zoom * 100)}%</span>
            <IconButton
              icon={ZoomIn}
              label="Zoom in"
              disabled={zoom === zooms.at(-1)}
              onClick={() => zoomBy(1)}
            />
          </div>
        </div>
      </div>
      <input
        ref={imageRef}
        type="file"
        accept={imageAccept}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => {
          const [picked] = Array.from(event.target.files ?? []);
          event.target.value = '';
          if (picked) void addImage(picked);
        }}
      />
      {making && (
        <SignatureModal
          isInitials={making === 'initials'}
          onClose={() => setMaking(undefined)}
          onUse={(signature) => {
            setSignatures([...signatures, { of: making, signature }]);
            setMaking(undefined);
            putSignature(signature, making);
          }}
        />
      )}
    </EditorFrame>
  );
}

/** How wide an element is, also after the window changes. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function IconButton({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Button variant="ghost" size="icon" aria-label={t(label)} disabled={disabled} onClick={onClick}>
      <Icon aria-hidden="true" />
    </Button>
  );
}

function Hint({ tool, isSigning }: { tool: ToolName; isSigning: boolean }) {
  const { t } = useLanguage();
  const { mode, label } = toolButtons[tool];
  const text = {
    select: isSigning
      ? 'Press Signature to make one. Then drag it into place, or pull a corner to change its size.'
      : 'Pick a tool, or press something you added to change it.',
    place: 'Press the page where it should go.',
    box: 'Drag on the page, from one corner to the other.',
    draw: 'Draw on the page. Press Select when you’re done.',
  }[mode];
  return (
    <>
      <h2 className="text-title">{t(tool === 'select' ? (isSigning ? 'Sign' : 'Edit') : label)}</h2>
      <p className="text-ink-muted">{t(text)}</p>
    </>
  );
}

/** What can be changed about the chosen item. */
function ItemFields({
  item,
  textRef,
  onAdjust,
  onDone,
  onChange,
}: {
  item: PageItem;
  textRef: React.RefObject<HTMLTextAreaElement | null>;
  /** During a change. */
  onAdjust: (item: PageItem) => void;
  onDone: () => void;
  /** For a change that is done at once. */
  onChange: (item: PageItem) => void;
}) {
  const { t } = useLanguage();
  const id = useId();
  const isLine = (item.type === 'ink' || item.type === 'shape') as boolean;
  const withThickness = (thickness: number) =>
    onAdjust({ ...(item as InkItem | ShapeItem), thickness });

  return (
    <>
      <h2 className="truncate text-title">{t(item.type === 'text' ? 'Text' : itemLabel(item))}</h2>
      {item.type === 'text' && (
        <>
          <div>
            <label htmlFor={id} className="mb-2 block text-label font-semibold">
              {t('Your text')}
            </label>
            <textarea
              ref={textRef}
              id={id}
              rows={3}
              value={item.text}
              onChange={({ target }) =>
                onAdjust({ ...item, text: target.value, ...measureText(target.value, item.size) })
              }
              onBlur={onDone}
              className="block w-full rounded-sm border border-control bg-surface px-3.5 py-2.5 outline-none focus:border-primary focus:inset-ring focus:inset-ring-primary"
            />
          </div>
          <Slider
            label="Text size"
            min={minTextSize}
            max={maxTextSize}
            value={item.size}
            onChange={(size) => onAdjust({ ...item, size, ...measureText(item.text, size) })}
            onCommit={onDone}
          />
        </>
      )}
      {isLine && 'thickness' in item && (
        <Slider
          label="Line width"
          min={0.5}
          max={12}
          step={0.5}
          value={item.thickness}
          onChange={withThickness}
          onCommit={onDone}
        />
      )}
      {item.type !== 'picture' && (
        <Swatches
          label="Color"
          colors={item.type === 'marker' ? markerColors : inkColors}
          value={item.color}
          onPick={(color) => onChange({ ...item, color })}
        />
      )}
      {item.type === 'picture' && (
        <p className="text-ink-muted">
          {t('Drag it into place, or pull a corner to change its size.')}
        </p>
      )}
    </>
  );
}
