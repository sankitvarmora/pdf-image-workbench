'use client';

import type { DownloadResult } from '@/components/download-state';
import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { swapExtension } from '@/lib/file-name';
import { formatBytes } from '@/lib/format';
import { readPdf } from '@/lib/pdf/read-pdf';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import { limits } from '@/src/config/limits';
import type { CompressGoal, Preset } from './compress';
import type { CompressInput } from './compress.worker';

interface CompressOptions {
  mode: Preset | 'size';
  /** In KB, or "other" to use `customKB`. */
  size: string;
  customKB: string;
}

const modes: readonly { value: CompressOptions['mode']; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'better', label: 'Better pictures' },
  { value: 'smallest', label: 'Smaller file' },
  { value: 'size', label: 'Fit under a size' },
];
const modeHelp: Record<CompressOptions['mode'], string> = {
  recommended: 'Good for email and reading on a screen.',
  better: 'Good for printing.',
  smallest: 'Pictures and scans look softer.',
  size: 'For forms with a size limit. We keep the best quality that fits.',
};
const sizes = [
  { value: '100', label: '100 KB' },
  { value: '200', label: '200 KB' },
  { value: '500', label: '500 KB' },
  { value: '1000', label: '1 MB' },
  { value: 'other', label: 'Another size' },
];
const customRange = { min: 20, max: limits.maxFileMB * 1000 };

export function CompressPdf() {
  return (
    <ToolPage
      tool={getTool('compress-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={CompressFields}
      defaultOptions={{ mode: 'recommended', size: '200', customKB: '' }}
      describeOptions={(options) =>
        options.mode === 'size'
          ? `Under ${sizeLabel(options)}`
          : (modes.find(({ value }) => value === options.mode)?.label ?? '')
      }
      checkOptions={(options) =>
        options.mode === 'size' && targetKB(options) === undefined ? sizeHint : undefined
      }
      process={compressInWorker}
      verb={{ action: 'Compress', working: 'Compressing' }}
      steps={['Opening your PDF', 'Making the pictures smaller', 'Writing the new file']}
      resultNoun="PDF"
      describeResult={describeResult}
    />
  );
}

const sizeHint = `Type a size from ${customRange.min} to ${customRange.max} KB.`;

function CompressFields({ value, onChange }: ToolOptionsProps<CompressOptions>) {
  const isWrong = value.customKB !== '' && targetKB(value) === undefined;
  return (
    <>
      <Select
        label="How to compress"
        help={modeHelp[value.mode]}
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
          help={isWrong ? undefined : `1 MB is 1000 KB.`}
          error={isWrong ? sizeHint : undefined}
          value={value.customKB}
          onChange={(event) => onChange({ ...value, customKB: event.target.value })}
        />
      )}
    </>
  );
}

function targetKB({ size, customKB }: CompressOptions): number | undefined {
  if (size !== 'other') return Number(size);
  const typed = customKB.trim();
  const kb = Number(typed);
  return /^\d+$/.test(typed) && kb >= customRange.min && kb <= customRange.max ? kb : undefined;
}

function sizeLabel(options: CompressOptions): string {
  if (options.size !== 'other')
    return sizes.find(({ value }) => value === options.size)?.label ?? '';
  const kb = targetKB(options);
  return kb === undefined ? 'a size you choose' : `${kb} KB`;
}

/** Forms count 1000 or 1024 bytes as a KB. The smaller one passes on both. */
const bytesPerKB = 1000;

function maxBytes(options: CompressOptions): number | undefined {
  const kb = options.mode === 'size' ? targetKB(options) : undefined;
  return kb === undefined ? undefined : kb * bytesPerKB;
}

function describeResult(
  [input]: readonly File[],
  output: File,
  options: CompressOptions,
): DownloadResult {
  const percent = Math.floor((1 - output.size / input.size) * 100);
  const limit = maxBytes(options);
  let note: string | undefined;
  if (limit !== undefined && output.size > limit) {
    note = `We couldn’t get it under ${sizeLabel(options)}. This is the smallest we can make it. A file with fewer pages may fit.`;
  } else if (percent < 1) {
    note = 'We found nothing to make smaller, so your PDF is almost the same.';
  }
  return {
    headline: percent < 1 ? 'Already small' : `${percent}% smaller`,
    before: formatBytes(input.size),
    after: formatBytes(output.size),
    note,
  };
}

async function compressInWorker(
  [file]: File[],
  options: CompressOptions,
  job: ToolJob,
): Promise<File> {
  const limit = maxBytes(options);
  const goal: CompressGoal =
    limit === undefined
      ? { preset: options.mode === 'size' ? 'recommended' : options.mode }
      : { maxBytes: limit };
  const compressed = await runWorker<CompressInput, Blob>(
    new Worker(new URL('./compress.worker.ts', import.meta.url), { type: 'module' }),
    { file, goal },
    job,
  );
  return new File([compressed], swapExtension(file.name, 'pdf', '-small'), {
    type: 'application/pdf',
  });
}
