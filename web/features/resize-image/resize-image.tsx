'use client';

import { useEffect, useState } from 'react';
import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImageSize, type ImageSize } from '@/lib/image/image-size';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { parseWhole, type Range } from '@/lib/whole-number';
import { runWorker } from '@/lib/worker-job';
import type { ResizeSettings } from './resize';
import type { ResizeInput } from './resize.worker';

interface ResizeOptions {
  by: ResizeSettings['by'];
  width: string;
  height: string;
  keepShape: boolean;
  percent: string;
}

/** Many phones can't draw a longer side. */
const pixelRange: Range = { min: 1, max: 16000 };
const percentRange: Range = { min: 1, max: 1000 };
const pixelHint = `Type a number from ${pixelRange.min} to ${pixelRange.max}.`;
const percentHint = `Type a number from ${percentRange.min} to ${percentRange.max}.`;

const ways = [
  { value: 'pixels', label: 'By pixels' },
  { value: 'percent', label: 'By percent' },
];

export function ResizeImage() {
  return (
    <ToolPage<ResizeOptions>
      tool={getTool('resize-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      readFile={readImage}
      Options={ResizeFields}
      defaultOptions={{ by: 'pixels', width: '', height: '', keepShape: true, percent: '50' }}
      describeOptions={describe}
      checkOptions={(options) => {
        const settings = toSettings(options);
        return typeof settings === 'string' ? settings : undefined;
      }}
      process={(files, options, job) => {
        const settings = toSettings(options);
        if (typeof settings === 'string') throw new Error(settings);
        return runWorker<ResizeInput, File>(
          new Worker(new URL('./resize.worker.ts', import.meta.url), { type: 'module' }),
          { files, settings },
          job,
        );
      }}
      verb={{ action: 'Resize', working: 'Resizing' }}
      steps={['Changing the size']}
      resultNoun="image"
    />
  );
}

/** The settings, or what is wrong with them. */
function toSettings({ by, keepShape, ...typed }: ResizeOptions): ResizeSettings | string {
  if (by === 'percent') {
    const percent = parseWhole(typed.percent, percentRange);
    return percent === undefined ? percentHint : { by, percent };
  }
  const width = parseWhole(typed.width, pixelRange);
  const height = parseWhole(typed.height, pixelRange);
  if ((typed.width.trim() && !width) || (typed.height.trim() && !height)) return pixelHint;
  if (!width && !height) return 'Type a width, a height, or both.';
  if (!keepShape && !(width && height)) return 'Type a width and a height.';
  return { by, width, height, keepShape };
}

function describe(options: ResizeOptions): string {
  const settings = toSettings(options);
  if (typeof settings === 'string') return 'Choose a size';
  if (settings.by === 'percent') return `${settings.percent}%`;
  return `${settings.width ?? '…'} × ${settings.height ?? '…'} px`;
}

function ResizeFields({ value, onChange, files }: ToolOptionsProps<ResizeOptions>) {
  const size = useSize(files.length === 1 ? files[0] : undefined);
  const wrong = (typed: string, range: Range, hint: string) =>
    typed.trim() && parseWhole(typed, range) === undefined ? hint : undefined;
  return (
    <>
      <Select
        label="How to resize"
        help={size && `Now ${size.width} × ${size.height} pixels.`}
        options={ways}
        value={value.by}
        onValueChange={(by) => onChange({ ...value, by: by === 'percent' ? by : 'pixels' })}
      />
      {value.by === 'percent' ? (
        <Input
          label="New size"
          suffix="%"
          inputMode="numeric"
          autoComplete="off"
          help="50% makes each side half as long."
          error={wrong(value.percent, percentRange, percentHint)}
          value={value.percent}
          onChange={(event) => onChange({ ...value, percent: event.target.value })}
        />
      ) : (
        <>
          <Input
            label="Width"
            suffix="px"
            inputMode="numeric"
            autoComplete="off"
            error={wrong(value.width, pixelRange, pixelHint)}
            value={value.width}
            onChange={(event) => onChange({ ...value, width: event.target.value })}
          />
          <Input
            label="Height"
            suffix="px"
            inputMode="numeric"
            autoComplete="off"
            error={wrong(value.height, pixelRange, pixelHint)}
            value={value.height}
            onChange={(event) => onChange({ ...value, height: event.target.value })}
          />
          <Toggle
            label="Keep the shape"
            help={
              value.keepShape
                ? 'The picture fits inside your size. You can leave one side empty.'
                : 'The picture is stretched to your exact size.'
            }
            checked={value.keepShape}
            onCheckedChange={(keepShape) => onChange({ ...value, keepShape })}
          />
        </>
      )}
    </>
  );
}

function useSize(file: File | undefined): ImageSize | undefined {
  const [found, setFound] = useState<{ file: File; size?: ImageSize }>();
  useEffect(() => {
    if (!file) return;
    let isGone = false;
    void readImageSize(file).then((size) => {
      if (!isGone) setFound({ file, size });
    });
    return () => {
      isGone = true;
    };
  }, [file]);
  return found?.file === file ? found?.size : undefined;
}
