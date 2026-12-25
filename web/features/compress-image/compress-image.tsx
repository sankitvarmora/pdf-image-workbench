'use client';

import type { DownloadResult } from '@/components/download-state';
import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { formatBytes } from '@/lib/format';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';
import { parseWhole, type Range } from '@/lib/whole-number';
import { runWorker } from '@/lib/worker-job';
import { limits } from '@/src/config/limits';
import type { ImageGoal, ImagePreset } from './compress';
import type { CompressImagesInput, CompressImagesOutput } from './compress.worker';

interface CompressOptions {
  mode: ImagePreset | 'size';
  /** In KB, or "other" to use `customKB`. */
  size: string;
  customKB: string;
}

const modes: readonly { value: CompressOptions['mode']; label: string; help: string }[] = [
  { value: 'recommended', label: 'Recommended', help: 'Looks the same on most screens.' },
  { value: 'better', label: 'Better quality', help: 'Good for printing.' },
  { value: 'smallest', label: 'Smaller file', help: 'Small details look softer.' },
  {
    value: 'size',
    label: 'Fit under a size',
    help: 'For forms with a size limit. We keep the best quality that fits.',
  },
];
const sizes = [
  { value: '20', label: '20 KB' },
  { value: '50', label: '50 KB' },
  { value: '100', label: '100 KB' },
  { value: '200', label: '200 KB' },
  { value: '500', label: '500 KB' },
  { value: 'other', label: 'Another size' },
];
const range: Range = { min: 5, max: limits.maxFileMB * 1000 };
const sizeHint = `Type a size from ${range.min} to ${range.max} KB.`;
/** Forms count 1000 or 1024 bytes as a KB. The smaller one passes on both. */
const bytesPerKB = 1000;

/** What the worker said about each result, for `describeResult`. */
const notes = new WeakMap<File, Pick<CompressImagesOutput, 'shrunk' | 'missed'>>();

export function CompressImage() {
  return (
    <ToolPage<CompressOptions>
      tool={getTool('compress-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      readFile={readImage}
      Options={CompressFields}
      defaultOptions={{ mode: 'recommended', size: '50', customKB: '' }}
      describeOptions={(options) =>
        options.mode === 'size'
          ? `Under ${sizeLabel(options)}`
          : (modes.find(({ value }) => value === options.mode)?.label ?? '')
      }
      checkOptions={(options) =>
        options.mode === 'size' && targetKB(options) === undefined ? sizeHint : undefined
      }
      process={compress}
      verb={{ action: 'Compress', working: 'Compressing' }}
      steps={['Making your pictures smaller']}
      resultNoun="image"
      describeResult={describeResult}
    />
  );
}

function CompressFields({ value, onChange }: ToolOptionsProps<CompressOptions>) {
  const isWrong = value.customKB !== '' && targetKB(value) === undefined;
  return (
    <>
      <Select
        label="How to compress"
        help={modes.find((mode) => mode.value === value.mode)?.help}
        options={modes}
        value={value.mode}
        onValueChange={(picked) => {
          const mode = modes.find((option) => option.value === picked)?.value;
          if (mode) onChange({ ...value, mode });
        }}
      />
      {value.mode === 'size' && (
        <Select
          label="Largest size"
          help="For each picture."
          options={sizes}
          value={value.size}
          onValueChange={(size) => onChange({ ...value, size })}
        />
      )}
      {value.mode === 'size' && value.size === 'other' && (
        <Input
          label="Your size"
          suffix="KB"
          inputMode="numeric"
          autoComplete="off"
          help={isWrong ? undefined : '1 MB is 1000 KB.'}
          error={isWrong ? sizeHint : undefined}
          value={value.customKB}
          onChange={(event) => onChange({ ...value, customKB: event.target.value })}
        />
      )}
    </>
  );
}

const targetKB = ({ size, customKB }: CompressOptions) =>
  size === 'other' ? parseWhole(customKB, range) : Number(size);

function sizeLabel(options: CompressOptions): string {
  const kb = targetKB(options);
  return kb === undefined ? 'a size you choose' : `${kb} KB`;
}

async function compress(files: File[], options: CompressOptions, job: ToolJob): Promise<File> {
  const goal: ImageGoal =
    options.mode === 'size'
      ? { maxBytes: (targetKB(options) ?? range.max) * bytesPerKB }
      : { preset: options.mode };
  const { file, ...note } = await runWorker<CompressImagesInput, CompressImagesOutput>(
    new Worker(new URL('./compress.worker.ts', import.meta.url), { type: 'module' }),
    { files, goal },
    job,
  );
  notes.set(file, note);
  return file;
}

function describeResult(
  input: readonly File[],
  output: File,
  options: CompressOptions,
): DownloadResult {
  const before = input.reduce((sum, file) => sum + file.size, 0);
  const percent = Math.floor((1 - output.size / before) * 100);
  const { missed = 0, shrunk = 0 } = notes.get(output) ?? {};
  let note: string | undefined;
  if (missed > 0) {
    note = `We couldn’t get every picture under ${sizeLabel(options)}. This is the smallest we can make it.`;
  } else if (shrunk > 0) {
    note = 'To fit your size, we also made the width and height smaller.';
  } else if (percent < 1) {
    note = 'We found nothing to make smaller, so your picture is the same.';
  }
  return {
    headline: percent < 1 ? 'Already small' : `${percent}% smaller`,
    before: formatBytes(before),
    after: formatBytes(output.size),
    note,
  };
}
