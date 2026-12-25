'use client';

import {
  Blend,
  Crop,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  Scaling,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { EditorFrame, EditorTool } from '@/components/editor/editor-frame';
import type { EditorProps } from '@/components/tool-page/tool-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Spinner } from '@/components/ui/spinner';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';
import { parseWhole } from '@/lib/whole-number';
import { fitFrame, fullFrame } from './crop';
import { CropFrame } from './crop-frame';
import {
  croppedSize,
  editedSize,
  mirrorEdits,
  paintEdits,
  turnEdits,
  type ImageEdits,
  type Size,
} from './edit';
import { noAdjustments, type Adjustments, type FilterName } from './look';

type Panel = 'crop' | 'rotate' | 'resize' | 'filters' | 'adjust';

const panels: readonly { panel: Panel; icon: typeof Crop; label: string }[] = [
  { panel: 'crop', icon: Crop, label: 'Crop' },
  { panel: 'rotate', icon: RotateCw, label: 'Rotate' },
  { panel: 'resize', icon: Scaling, label: 'Resize' },
  { panel: 'filters', icon: Blend, label: 'Filters' },
  { panel: 'adjust', icon: SlidersHorizontal, label: 'Adjust' },
];
const ratios: readonly { label: string; ratio?: number }[] = [
  { label: 'Free' },
  { label: 'Square', ratio: 1 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '16:9', ratio: 16 / 9 },
  { label: '9:16', ratio: 9 / 16 },
];
const filters: readonly { filter: FilterName; label: string }[] = [
  { filter: 'none', label: 'Original' },
  { filter: 'vivid', label: 'Vivid' },
  { filter: 'warm', label: 'Warm' },
  { filter: 'cool', label: 'Cool' },
  { filter: 'faded', label: 'Faded' },
  { filter: 'gray', label: 'Gray' },
  { filter: 'old', label: 'Old photo' },
];
const adjustments: readonly { name: keyof Adjustments; label: string }[] = [
  { name: 'brightness', label: 'Brightness' },
  { name: 'contrast', label: 'Contrast' },
  { name: 'color', label: 'Color' },
  { name: 'warmth', label: 'Warmth' },
];
/** The longest side of the picture on the screen, so a large photo doesn't fill a phone's memory. */
const previewSide = 1400;
const maxSide = 16000;

export const CropEditor = (props: EditorProps<ImageEdits>) => <Editor {...props} cropOnly />;
export const ImageEditor = (props: EditorProps<ImageEdits>) => <Editor {...props} />;

function Editor({
  file,
  value,
  onChange,
  action,
  note,
  cropOnly = false,
}: EditorProps<ImageEdits> & { cropOnly?: boolean }) {
  const { t } = useLanguage();
  const [panel, setPanel] = useState<Panel>('crop');
  const [ratio, setRatio] = useState<number>();
  /** A change that isn't finished, such as a drag. */
  const [draft, setDraft] = useState<ImageEdits>();
  const { picture, size, failed } = usePicture(file);
  const edits = draft ?? value;

  function commit(next: ImageEdits) {
    setDraft(undefined);
    if (JSON.stringify(next) !== JSON.stringify(value)) onChange(next);
  }

  // Below here, `size` is the size of the real picture, as the person sees it now.
  const turned = size && croppedSize(size, { ...edits, crop: fullFrame });
  const frameRatio = ratio && turned && (ratio * turned.height) / turned.width;
  const result = size && editedSize(size, edits);

  function pickRatio(next: number | undefined) {
    setRatio(next);
    if (next && turned) {
      const crop = fitFrame(value.crop, (next * turned.height) / turned.width);
      commit({ ...value, crop });
    }
  }

  const side = size && turned && (
    <>
      <h2 className="text-title">{t(panels.find((item) => item.panel === panel)?.label)}</h2>
      {panel === 'crop' && (
        <>
          <Choices
            label="Shape"
            options={ratios.map((item) => ({ label: item.label, value: item.ratio }))}
            value={ratio}
            onPick={pickRatio}
          />
          <p className="text-ink-muted">
            {t('Drag the corners or edges. Drag inside the frame to move it.')}
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setRatio(undefined);
              commit({ ...value, crop: fullFrame });
            }}
          >
            <RotateCcw aria-hidden="true" />
            {t('Reset crop')}
          </Button>
        </>
      )}
      {panel === 'rotate' && (
        <div className="space-y-3 *:w-full">
          {[
            { icon: RotateCcw, label: 'Turn left', next: () => turnEdits(value, 'left') },
            { icon: RotateCw, label: 'Turn right', next: () => turnEdits(value, 'right') },
            { icon: FlipHorizontal2, label: 'Mirror image', next: () => mirrorEdits(value) },
          ].map(({ icon: Icon, label, next }) => (
            <Button
              key={label}
              variant="secondary"
              onClick={() => {
                // A 4:5 frame is 5:4 after a turn.
                setRatio(undefined);
                commit(next());
              }}
            >
              <Icon aria-hidden="true" />
              {t(label)}
            </Button>
          ))}
        </div>
      )}
      {panel === 'resize' && (
        <ResizeFields
          size={croppedSize(size, value)}
          scale={value.scale}
          onScale={(scale) => commit({ ...value, scale })}
        />
      )}
      {panel === 'filters' && (
        <Choices
          label="Filter"
          options={filters.map((item) => ({ label: item.label, value: item.filter }))}
          value={value.filter}
          onPick={(filter) => commit({ ...value, filter })}
        />
      )}
      {panel === 'adjust' && (
        <>
          {adjustments.map(({ name, label }) => (
            <Slider
              key={name}
              label={label}
              min={-100}
              max={100}
              value={edits.adjustments[name]}
              onChange={(amount) =>
                setDraft({ ...edits, adjustments: { ...edits.adjustments, [name]: amount } })
              }
              onCommit={() => commit(edits)}
            />
          ))}
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => commit({ ...value, adjustments: noAdjustments })}
          >
            <RotateCcw aria-hidden="true" />
            {t('Reset')}
          </Button>
        </>
      )}
    </>
  );

  return (
    <EditorFrame
      action={action}
      note={note}
      side={side}
      tools={
        cropOnly ? (
          // The slim row would be empty, so it says what to do.
          <p className="flex min-h-14 items-center px-2 font-semibold">
            {t('Choose the part to keep')}
          </p>
        ) : (
          panels.map((item) => (
            <EditorTool
              key={item.panel}
              icon={item.icon}
              label={item.label}
              active={panel === item.panel}
              onClick={() => {
                commit(edits);
                setPanel(item.panel);
              }}
            />
          ))
        )
      }
    >
      <div className="flex min-h-[55dvh] flex-col items-center justify-center gap-6 p-6 lg:sticky lg:top-19 lg:h-[calc(100dvh-4.75rem)] lg:min-h-160 lg:p-10">
        {failed && <p role="alert">{t('This picture can’t be shown. Open another one.')}</p>}
        {!picture && !failed && <Spinner className="size-8 text-primary" />}
        {picture && size && (
          <>
            <Preview
              picture={picture}
              edits={panel === 'crop' ? { ...edits, crop: fullFrame } : edits}
            >
              {panel === 'crop' && turned && (
                <CropFrame
                  frame={edits.crop}
                  ratio={frameRatio}
                  min={smallestFrame(turned)}
                  onChange={(crop) => setDraft({ ...value, crop })}
                  onCommit={(crop) => commit({ ...value, crop })}
                />
              )}
            </Preview>
            <p
              role="status"
              className="rounded-md border border-ink bg-surface px-4 py-2.5 font-semibold"
            >
              {`${result?.width} × ${result?.height} px`}
            </p>
          </>
        )}
      </div>
    </EditorFrame>
  );
}

/** Large enough to hold on a phone, and at least one pixel. */
const smallestFrame = ({ width, height }: Size): { width: number; height: number } => ({
  width: Math.min(1, Math.max(0.05, 1 / width)),
  height: Math.min(1, Math.max(0.05, 1 / height)),
});

/** The picture as it will be, as large as there is room for. */
function Preview({
  picture,
  edits,
  children,
}: {
  picture: ImageBitmap;
  edits: ImageEdits;
  children?: React.ReactNode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { width, height } = croppedSize(picture, edits);

  useEffect(() => {
    // Once for each frame on the screen, however fast a slider moves.
    const frame = requestAnimationFrame(() => {
      const canvas = ref.current;
      const context = canvas?.getContext('2d', { willReadFrequently: true });
      if (!canvas || !context) return;
      canvas.width = width;
      canvas.height = height;
      paintEdits(context, picture, edits, { width, height });
    });
    return () => cancelAnimationFrame(frame);
  }, [picture, edits, width, height]);

  return (
    <div className="[container-type:size] flex min-h-0 w-full flex-1 items-center justify-center max-lg:h-[55dvh] max-lg:flex-none">
      <div
        className="relative"
        // As large as there is room for, in both directions.
        style={{
          aspectRatio: `${width} / ${height}`,
          width: `min(100cqw, 100cqh * ${width / height})`,
        }}
      >
        <canvas ref={ref} className="absolute inset-0 size-full" />
        {children}
      </div>
    </div>
  );
}

function usePicture(file: File) {
  const [found, setFound] = useState<{ picture?: ImageBitmap; size?: Size; failed?: boolean }>({});
  useEffect(() => {
    let isGone = false;
    let opened: ImageBitmap | undefined;
    openSmall(file).then(
      ({ picture, size }) => {
        opened = picture;
        if (isGone) picture.close();
        else setFound({ picture, size });
      },
      () => !isGone && setFound({ failed: true }),
    );
    return () => {
      isGone = true;
      opened?.close();
    };
  }, [file]);
  return found;
}

/** A small copy for the screen, the right way up, and the size of the real picture. */
async function openSmall(file: File) {
  const picture = await createImageBitmap(file);
  const { width, height } = picture;
  const scale = Math.min(1, previewSide / Math.max(width, height));
  if (scale === 1) return { picture, size: { width, height } };
  try {
    const small = await createImageBitmap(picture, {
      resizeWidth: Math.max(1, Math.round(width * scale)),
      resizeHeight: Math.max(1, Math.round(height * scale)),
      resizeQuality: 'high',
    });
    return { picture: small, size: { width, height } };
  } finally {
    picture.close();
  }
}

/** A few buttons, of which one is chosen. */
function Choices<Value>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { label: string; value: Value }[];
  value: Value;
  onPick: (value: Value) => void;
}) {
  const { t } = useLanguage();
  return (
    <div role="group" aria-label={t(label)} className="grid grid-cols-3 gap-2">
      {options.map((option) => {
        const isPicked = option.value === value;
        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={isPicked}
            onClick={() => onPick(option.value)}
            className={cn(
              'min-h-11 cursor-pointer rounded-sm border px-2 text-label font-semibold transition-colors duration-120',
              isPicked
                ? 'border-primary bg-primary-tint'
                : 'border-control hover:border-ink hover:bg-sunken active:bg-line',
            )}
          >
            {t(option.label)}
          </button>
        );
      })}
    </div>
  );
}

/** Width and height that follow each other. A size counts when the person leaves the field. */
function ResizeFields({
  size,
  scale,
  onScale,
}: {
  size: Size;
  scale: number;
  onScale: (scale: number) => void;
}) {
  const [typed, setTyped] = useState<{ side: keyof Size; text: string }>();
  const range = { min: 1, max: maxSide };
  const field = (side: keyof Size, label: string) => {
    const isTyping = typed?.side === side;
    const pixels = isTyping ? parseWhole(typed.text, range) : undefined;
    const isWrong = isTyping && pixels === undefined;
    const finish = () => {
      if (pixels !== undefined) onScale(pixels / size[side]);
      setTyped(undefined);
    };
    return (
      <Input
        label={label}
        suffix="px"
        inputMode="numeric"
        autoComplete="off"
        error={
          isWrong && typed.text ? `Type a number from ${range.min} to ${range.max}.` : undefined
        }
        value={isTyping ? typed.text : String(Math.max(1, Math.round(size[side] * scale)))}
        onChange={(event) => setTyped({ side, text: event.target.value })}
        onBlur={finish}
        onKeyDown={(event) => {
          if (event.key === 'Enter') finish();
        }}
      />
    );
  };
  return (
    <>
      {field('width', 'Width')}
      {field('height', 'Height')}
      <ResetSize isOff={scale === 1} onClick={() => onScale(1)} />
    </>
  );
}

function ResetSize({ isOff, onClick }: { isOff: boolean; onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <Button variant="secondary" className="w-full" disabled={isOff} onClick={onClick}>
      <RotateCcw aria-hidden="true" />
      {t('Original size')}
    </Button>
  );
}
