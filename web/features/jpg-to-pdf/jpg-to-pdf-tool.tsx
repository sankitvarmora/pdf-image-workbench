'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Select, type SelectOption } from '@/components/ui/select';
import { Toggle } from '@/components/ui/toggle';
import { toFileName } from '@/lib/file-name';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import type { PageSettings } from './jpg-to-pdf';
import type { JpgToPdfInput } from './jpg-to-pdf.worker';

interface JpgToPdfOptions extends PageSettings {
  name: string;
}

const pageSizes: readonly (SelectOption & { value: PageSettings['pageSize'] })[] = [
  { value: 'a4', label: 'A4' },
  { value: 'picture', label: 'Same as each picture' },
];

export function JpgToPdf() {
  return (
    <ToolPage<JpgToPdfOptions>
      tool={getTool('jpg-to-pdf')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="images"
      reorderable
      readFile={readImage}
      Options={JpgToPdfFields}
      defaultOptions={{ name: 'pictures', pageSize: 'a4', border: true }}
      describeOptions={(options) =>
        `${outputName(options)}, ${options.pageSize === 'a4' ? 'A4 pages' : 'pages like the pictures'}`
      }
      process={convert}
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={['Putting your pictures on pages']}
      resultNoun="PDF"
    />
  );
}

function JpgToPdfFields({ value, onChange }: ToolOptionsProps<JpgToPdfOptions>) {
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
          onChange({ ...value, pageSize: picked === 'picture' ? 'picture' : 'a4' })
        }
      />
      <Toggle
        label="White border"
        help="Around each picture, for printing"
        checked={value.border}
        onCheckedChange={(border) => onChange({ ...value, border })}
      />
    </>
  );
}

const outputName = ({ name }: JpgToPdfOptions) => toFileName(name, 'pdf', 'pictures');

async function convert(files: File[], options: JpgToPdfOptions, job: ToolJob): Promise<File> {
  const pdf = await runWorker<JpgToPdfInput, Blob>(
    new Worker(new URL('./jpg-to-pdf.worker.ts', import.meta.url), { type: 'module' }),
    { files, settings: options },
    job,
  );
  return new File([pdf], outputName(options), { type: 'application/pdf' });
}
