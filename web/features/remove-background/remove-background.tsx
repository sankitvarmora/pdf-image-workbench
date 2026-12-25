'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { CutOutInput } from './remove.worker';

export interface CutOutSettings {
  quality: 'best' | 'quick';
  background: 'none' | 'white';
}

const backgrounds = [
  { value: 'none', label: 'Nothing (PNG)', help: 'Put the cutout on any color or picture later.' },
  { value: 'white', label: 'White (JPG)', help: 'For documents and online shops.' },
];
const qualities = [
  { value: 'best', label: 'Best edges', help: 'Loads 44 MB the first time.' },
  { value: 'quick', label: 'Quick', help: 'Loads 5 MB the first time. It can miss thin parts.' },
];

export function RemoveBackground() {
  return (
    <ToolPage<CutOutSettings>
      tool={getTool('remove-background')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      readFile={readImage}
      Options={CutOutFields}
      defaultOptions={{ quality: 'best', background: 'none' }}
      describeOptions={({ quality, background }) =>
        `${labelOf(backgrounds, background)}, ${labelOf(qualities, quality)}`
      }
      process={(files, settings, job) =>
        runWorker<CutOutInput, File>(
          new Worker(new URL('./remove.worker.ts', import.meta.url), { type: 'module' }),
          { files, settings },
          job,
        )
      }
      verb={{ action: 'Cut out', working: 'Cutting out' }}
      steps={['Loading the tool', 'Finding the subject']}
      resultNoun="image"
    />
  );
}

const labelOf = (options: typeof qualities, value: string) =>
  options.find((option) => option.value === value)?.label ?? '';

function CutOutFields({ value, onChange }: ToolOptionsProps<CutOutSettings>) {
  return (
    <>
      <Select
        label="New background"
        help={backgrounds.find((option) => option.value === value.background)?.help}
        options={backgrounds}
        value={value.background}
        onValueChange={(background) =>
          onChange({ ...value, background: background === 'white' ? background : 'none' })
        }
      />
      <Select
        label="Quality"
        help={qualities.find((option) => option.value === value.quality)?.help}
        options={qualities}
        value={value.quality}
        onValueChange={(quality) =>
          onChange({ ...value, quality: quality === 'quick' ? quality : 'best' })
        }
      />
    </>
  );
}
