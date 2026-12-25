'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { ConvertInput } from './convert.worker';

export interface PhotoSettings {
  type: 'image/jpeg' | 'image/png';
  /** Of a JPG, up to 100. */
  quality: string;
}

const types = [
  { value: 'image/jpeg', label: 'JPG' },
  { value: 'image/png', label: 'PNG' },
];
const qualities = [
  { value: '92', label: 'High', help: 'Looks the same as the photo.' },
  { value: '75', label: 'Medium', help: 'Smaller files, quick to send.' },
];

export function HeicToJpg() {
  return (
    <ToolPage<PhotoSettings>
      tool={getTool('heic-to-jpg')}
      accept=".heic,.heif,image/heic,image/heif"
      acceptLabel="HEIC photos"
      fileNoun="photos"
      readFile={readImage}
      Options={PhotoFields}
      defaultOptions={{ type: 'image/jpeg', quality: '92' }}
      describeOptions={({ type }) => types.find(({ value }) => value === type)?.label ?? ''}
      process={(files, settings, job) =>
        runWorker<ConvertInput, File>(
          new Worker(new URL('./convert.worker.ts', import.meta.url), { type: 'module' }),
          { files, settings },
          job,
        )
      }
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={['Converting your photos']}
      resultNoun="image"
    />
  );
}

function PhotoFields({ value, onChange }: ToolOptionsProps<PhotoSettings>) {
  return (
    <>
      <Select
        label="Kind of picture"
        help={
          value.type === 'image/png' ? 'Large files that keep every detail.' : 'Works everywhere.'
        }
        options={types}
        value={value.type}
        onValueChange={(type) =>
          onChange({ ...value, type: type === 'image/png' ? type : 'image/jpeg' })
        }
      />
      {value.type === 'image/jpeg' && (
        <Select
          label="Quality"
          help={qualities.find((option) => option.value === value.quality)?.help}
          options={qualities}
          value={value.quality}
          onValueChange={(quality) => onChange({ ...value, quality })}
        />
      )}
    </>
  );
}
