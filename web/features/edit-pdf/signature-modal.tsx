'use client';

import '@fontsource/caveat/600.css';
import { Eraser, Pencil, Type, Upload } from 'lucide-react';
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Swatches } from '@/components/ui/swatches';
import { useLanguage } from '@/lib/i18n/use-language';
import { imageAccept } from '@/lib/image/formats';
import { ToolError } from '@/lib/tool-job';
import { cn } from '@/lib/utils';
import { inkColors, inkFrom, smoothLine, toSvgPath, type InkItem, type Point } from './items';
import { readyPicture, signatureFont, typedSignature, type ReadyPicture } from './pictures';

/** A signature that was made, ready to be put on a page. */
export type Signature =
  | { kind: 'ink'; strokes: InkItem['strokes']; color: string; width: number; height: number }
  | ({ kind: 'picture' } & ReadyPicture);

const ways = [
  { way: 'draw', icon: Pencil, label: 'Draw' },
  { way: 'type', icon: Type, label: 'Type' },
  { way: 'upload', icon: Upload, label: 'Upload' },
] as const;
type Way = (typeof ways)[number]['way'];

/** Blue and black, the colors of a pen. */
const penColors = inkColors.slice(0, 2);
const pad = { width: 560, height: 230 };
const penWidth = 3.5;

export function SignatureModal({
  isInitials,
  onUse,
  onClose,
}: {
  isInitials: boolean;
  onUse: (signature: Signature) => void;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const id = useId();
  const [way, setWay] = useState<Way>('draw');
  const [strokes, setStrokes] = useState<readonly (readonly Point[])[]>([]);
  const [text, setText] = useState('');
  const [uploaded, setUploaded] = useState<{ picture: ReadyPicture; url: string }>();
  const [color, setColor] = useState(penColors[0].value);
  const [problem, setProblem] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);

  const isReady = { draw: strokes.length > 0, type: text.trim() !== '', upload: Boolean(uploaded) }[
    way
  ];

  async function use() {
    if (way === 'draw') {
      const { frame, strokes: inside } = inkFrom(strokes);
      return onUse({ kind: 'ink', strokes: inside, color, ...frame });
    }
    const picture = way === 'type' ? await typedSignature(text.trim(), color) : uploaded?.picture;
    if (picture) onUse({ kind: 'picture', ...picture });
  }

  async function upload(file: File) {
    setProblem(undefined);
    try {
      const picture = await readyPicture(file, true);
      setUploaded({ picture, url: URL.createObjectURL(picture.picture) });
    } catch (error) {
      setProblem(error instanceof ToolError ? error.message : 'This picture can’t be opened.');
    }
  }

  function moveTab(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const place = ways.findIndex((item) => item.way === way);
    const next = ways[(place + step + ways.length) % ways.length].way;
    setWay(next);
    document.getElementById(`${id}-${next}`)?.focus();
  }

  return (
    <Modal
      wide
      title={isInitials ? 'Create your initials' : 'Create your signature'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button disabled={!isReady} onClick={use}>
            {t(isInitials ? 'Use initials' : 'Use signature')}
          </Button>
        </>
      }
    >
      <div role="tablist" className="mb-5 flex border-b border-line">
        {ways.map(({ way: own, icon: Icon, label }) => (
          <button
            key={own}
            id={`${id}-${own}`}
            type="button"
            role="tab"
            aria-selected={way === own}
            aria-controls={`${id}-panel`}
            tabIndex={way === own ? 0 : -1}
            onClick={() => setWay(own)}
            onKeyDown={moveTab}
            className={cn(
              'flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2.5 border-b-3 font-semibold',
              way === own
                ? 'border-primary'
                : 'border-transparent text-ink-muted hover:border-control hover:bg-sunken hover:text-ink',
            )}
          >
            <Icon aria-hidden="true" className="size-5" />
            {t(label)}
          </button>
        ))}
      </div>
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-${way}`}
        className="space-y-4"
      >
        {way === 'draw' && <DrawingPad strokes={strokes} color={color} onChange={setStrokes} />}
        {way === 'type' && (
          <>
            <Input
              label={isInitials ? 'Your initials' : 'Your name'}
              autoComplete="off"
              maxLength={50}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <p
              aria-hidden="true"
              className="flex min-h-28 items-center justify-center overflow-hidden rounded-md border border-control bg-on-footer px-4 text-h1 whitespace-nowrap"
              style={{ fontFamily: signatureFont, fontWeight: 600, color }}
            >
              {text}
            </p>
          </>
        )}
        {way === 'upload' && (
          <>
            <div className="flex h-44 items-center justify-center rounded-md border border-control bg-on-footer p-4">
              {uploaded && (
                // The picture is a local blob, so there is nothing for next/image to optimise.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={uploaded.url} alt={t('Your signature')} className="max-h-full" />
              )}
            </div>
            <Button variant="secondary" onClick={() => inputRef.current?.click()}>
              <Upload aria-hidden="true" />
              {t('Choose a picture')}
            </Button>
            <p role={problem && 'alert'} className={cn('text-label', problem && 'text-error')}>
              {t(problem ?? 'A photo of your signature on white paper. We take the paper out.')}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept={imageAccept}
              tabIndex={-1}
              aria-hidden="true"
              className="hidden"
              onChange={(event) => {
                const [file] = Array.from(event.target.files ?? []);
                event.target.value = '';
                if (file) void upload(file);
              }}
            />
          </>
        )}
        {way !== 'upload' && (
          <div className="flex items-end justify-between">
            <Swatches label="Ink" colors={penColors} value={color} onPick={setColor} />
            {way === 'draw' && (
              <Button
                variant="ghost"
                size="sm"
                disabled={strokes.length === 0}
                onClick={() => setStrokes([])}
              >
                <Eraser aria-hidden="true" />
                {t('Erase')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function DrawingPad({
  strokes,
  color,
  onChange,
}: {
  strokes: readonly (readonly Point[])[];
  color: string;
  onChange: (strokes: readonly (readonly Point[])[]) => void;
}) {
  const { t } = useLanguage();
  const [current, setCurrent] = useState<readonly Point[]>();

  function place(event: PointerEvent<SVGSVGElement>): Point {
    const box = event.currentTarget.getBoundingClientRect();
    return [
      ((event.clientX - box.left) / box.width) * pad.width,
      ((event.clientY - box.top) / box.height) * pad.height,
    ];
  }

  return (
    <svg
      role="img"
      aria-label={t('Draw here with your finger or mouse')}
      viewBox={`0 0 ${pad.width} ${pad.height}`}
      className="w-full cursor-crosshair touch-none rounded-md border border-control bg-on-footer"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        setCurrent([place(event)]);
      }}
      onPointerMove={(event) => {
        if (current) setCurrent([...current, place(event)]);
      }}
      onPointerUp={() => {
        if (current) onChange([...strokes, current]);
        setCurrent(undefined);
      }}
      onPointerCancel={() => setCurrent(undefined)}
    >
      <path d={`M40 ${pad.height - 50}H${pad.width - 40}`} className="stroke-footer-muted" />
      {[...strokes, ...(current ? [current] : [])].map((stroke, index) => (
        <path
          key={index}
          d={toSvgPath(smoothLine(stroke))}
          fill="none"
          stroke={color}
          strokeWidth={penWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
