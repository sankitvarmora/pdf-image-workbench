'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { toFileName } from '@/lib/file-name';
import { readPdf } from '@/lib/pdf/read-pdf';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { MergeSettings } from './merge';
import type { MergeInput } from './merge.worker';

interface MergeOptions extends MergeSettings {
  name: string;
}

const defaultOptions: MergeOptions = {
  name: 'merged',
  pageSize: 'original',
  keepBookmarks: true,
  addPageNumbers: false,
};

const pageSizes: readonly (SelectOption & { value: MergeSettings['pageSize'] })[] = [
  { value: 'original', label: 'Keep each page as it is' },
  { value: 'a4', label: 'Make every page A4' },
];

export function MergePdf() {
  return (
    <ToolPage
      tool={getTool('merge-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDFs"
      minFiles={2}
      reorderable
      readFile={readPdf}
      Options={MergeFields}
      defaultOptions={defaultOptions}
      describeOptions={(options) =>
        `${outputName(options)}, ${options.pageSize === 'a4' ? 'A4 pages' : 'original page sizes'}`
      }
      process={mergeInWorker}
      verb={{ action: 'Merge', working: 'Merging' }}
      steps={['Copying the pages', 'Writing the new file']}
      resultNoun="PDF"
      nextTool={getTool('compress-pdf')}
    />
  );
}

function MergeFields({ value, onChange }: ToolOptionsProps<MergeOptions>) {
  return (
    <>
      <Input
        label="Save as"
        suffix=".pdf"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <Select
        label="Page size"
        options={pageSizes}
        value={value.pageSize}
        onValueChange={(picked) =>
          onChange({ ...value, pageSize: picked === 'a4' ? 'a4' : 'original' })
        }
      />
      <Toggle
        label="Keep bookmarks"
        help="Links in each file’s outline"
        checked={value.keepBookmarks}
        onCheckedChange={(keepBookmarks) => onChange({ ...value, keepBookmarks })}
      />
      <Toggle
        label="Add page numbers"
        help="At the bottom of every page"
        checked={value.addPageNumbers}
        onCheckedChange={(addPageNumbers) => onChange({ ...value, addPageNumbers })}
      />
    </>
  );
}

function outputName({ name }: MergeOptions) {
  return toFileName(name, 'pdf', defaultOptions.name);
}

async function mergeInWorker(files: File[], options: MergeOptions, job: ToolJob): Promise<File> {
  const bytes = await runWorker<MergeInput, Uint8Array<ArrayBuffer>>(
    new Worker(new URL('./merge.worker.ts', import.meta.url), { type: 'module' }),
    { files, settings: options },
    job,
  );
  return new File([bytes], outputName(options), { type: 'application/pdf' });
}
