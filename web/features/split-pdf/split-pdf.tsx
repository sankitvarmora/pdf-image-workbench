'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { parseRanges, rangeHint } from '@/lib/pdf/page-ranges';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { parseWhole, type Range } from '@/lib/whole-number';
import { runWorker } from '@/lib/worker-job';
import { limits } from '@/src/config/limits';
import type { SplitSettings } from './split';
import type { SplitInput } from './split.worker';

interface SplitOptions {
  by: 'each' | 'ranges' | 'every';
  ranges: string;
  together: boolean;
  every: string;
}

const ways: readonly { value: SplitOptions['by']; label: string }[] = [
  { value: 'each', label: 'Every page on its own' },
  { value: 'ranges', label: 'Pages I choose' },
  { value: 'every', label: 'Groups of pages' },
];
const everyRange: Range = { min: 1, max: limits.maxPages };
const everyHint = `Type a number from ${everyRange.min} to ${everyRange.max}.`;

export function SplitPdf() {
  return (
    <ToolPage<SplitOptions>
      tool={getTool('split-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={SplitFields}
      defaultOptions={{ by: 'each', ranges: '', together: false, every: '2' }}
      describeOptions={({ by }) => ways.find(({ value }) => value === by)?.label ?? ''}
      checkOptions={(options, [file]) => {
        const settings = toSettings(options, file.pages);
        return typeof settings === 'string' ? settings : undefined;
      }}
      process={([file], options, job) => {
        const settings = toSettings(options);
        if (typeof settings === 'string') throw new Error(settings);
        return runWorker<SplitInput, File>(
          new Worker(new URL('./split.worker.ts', import.meta.url), { type: 'module' }),
          { file, settings },
          job,
        );
      }}
      verb={{ action: 'Split', working: 'Splitting' }}
      steps={['Copying the pages']}
      resultNoun="PDF"
    />
  );
}

/** The settings, or what is wrong with them. */
function toSettings(options: SplitOptions, pageCount?: number): SplitSettings | string {
  if (options.by === 'each') return { by: 'every', pages: 1 };
  if (options.by === 'every') {
    const pages = parseWhole(options.every, everyRange);
    return pages === undefined ? everyHint : { by: 'every', pages };
  }
  const ranges = parseRanges(options.ranges, pageCount);
  return ranges ? { by: 'ranges', ranges, together: options.together } : rangeHint(pageCount);
}

function SplitFields({ value, onChange, pages }: ToolOptionsProps<SplitOptions>) {
  const hasWrongRanges = value.ranges.trim() !== '' && !parseRanges(value.ranges, pages);
  return (
    <>
      <Select
        label="How to split"
        options={ways}
        value={value.by}
        onValueChange={(picked) => {
          const by = ways.find((option) => option.value === picked)?.value;
          if (by) onChange({ ...value, by });
        }}
      />
      {value.by === 'ranges' && (
        <>
          <Input
            label="Pages"
            autoComplete="off"
            help={rangeHint(pages)}
            error={hasWrongRanges ? rangeHint(pages) : undefined}
            value={value.ranges}
            onChange={(event) => onChange({ ...value, ranges: event.target.value })}
          />
          <Toggle
            label="Put them in one PDF"
            help="Otherwise each part gets its own file"
            checked={value.together}
            onCheckedChange={(together) => onChange({ ...value, together })}
          />
        </>
      )}
      {value.by === 'every' && (
        <Input
          label="Pages in each file"
          inputMode="numeric"
          autoComplete="off"
          error={parseWhole(value.every, everyRange) === undefined ? everyHint : undefined}
          value={value.every}
          onChange={(event) => onChange({ ...value, every: event.target.value })}
        />
      )}
    </>
  );
}
