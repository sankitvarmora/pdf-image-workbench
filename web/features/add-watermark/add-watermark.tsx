'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { WatermarkSettings } from './watermark';
import type { WatermarkInput } from './watermark.worker';

type Choices<Value> = readonly (SelectOption & { value: Value })[];

const places: Choices<WatermarkSettings['place']> = [
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-right', label: 'Top right' },
  { value: 'top-left', label: 'Top left' },
  { value: 'center', label: 'In the middle' },
  { value: 'repeat', label: 'All over the picture' },
];
const sizes: Choices<WatermarkSettings['size']> = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];
const colors: Choices<WatermarkSettings['color']> = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
];
const maxLetters = 80;

export function AddWatermark() {
  return (
    <ToolPage<WatermarkSettings>
      tool={getTool('add-watermark')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      readFile={readImage}
      Options={WatermarkFields}
      defaultOptions={{
        text: '',
        place: 'bottom-right',
        size: 'medium',
        color: 'white',
        isFaint: false,
      }}
      describeOptions={({ place }) => labelOf(places, place)}
      checkOptions={({ text }) => (text.trim() ? undefined : 'Type the text of your watermark.')}
      process={(files, options, job) =>
        runWorker<WatermarkInput, File>(
          new Worker(new URL('./watermark.worker.ts', import.meta.url), { type: 'module' }),
          { files, settings: { ...options, text: options.text.trim() } },
          job,
        )
      }
      verb={{ action: 'Mark', working: 'Adding the watermark' }}
      steps={['Writing on your pictures']}
      resultNoun="image"
    />
  );
}

const labelOf = (options: readonly SelectOption[], value: string) =>
  options.find((option) => option.value === value)?.label ?? '';

function WatermarkFields({ value, onChange }: ToolOptionsProps<WatermarkSettings>) {
  return (
    <>
      <Input
        label="Your text"
        help="Such as your name, or © and your shop."
        maxLength={maxLetters}
        autoComplete="off"
        value={value.text}
        onChange={(event) => onChange({ ...value, text: event.target.value })}
      />
      <Select
        label="Place"
        options={places}
        value={value.place}
        onValueChange={(picked) =>
          onChange({ ...value, place: valueOf(places, picked) ?? value.place })
        }
      />
      <Select
        label="Text size"
        options={sizes}
        value={value.size}
        onValueChange={(picked) =>
          onChange({ ...value, size: valueOf(sizes, picked) ?? value.size })
        }
      />
      <Select
        label="Text color"
        options={colors}
        value={value.color}
        onValueChange={(picked) =>
          onChange({ ...value, color: valueOf(colors, picked) ?? value.color })
        }
      />
      <Toggle
        label="Faint text"
        help="Shows more of the picture"
        checked={value.isFaint}
        onCheckedChange={(isFaint) => onChange({ ...value, isFaint })}
      />
    </>
  );
}

function valueOf<Value extends string>(options: Choices<Value>, picked: string) {
  return options.find((option) => option.value === picked)?.value;
}
