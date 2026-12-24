'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { swapExtension } from '@/lib/file-name';
import { readPdf } from '@/lib/pdf/read-pdf';
import { runServerJob, serverNotice, serverSteps } from '@/lib/server-job';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';

const slug = 'ocr-pdf';

/** Goes to the server as it is. */
interface OcrOptions {
  language: string;
  output: string;
}

const languages = [
  { value: 'en+hi', label: 'English and Hindi' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
];
const outputs = [
  { value: 'pdf', label: 'PDF you can search' },
  { value: 'text', label: 'Text only' },
];

export function OcrPdf() {
  return (
    <ToolPage
      tool={getTool(slug)}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={OcrFields}
      defaultOptions={{ language: 'en+hi', output: 'pdf' }}
      describeOptions={({ language, output }) =>
        `${labelOf(languages, language)}, ${labelOf(outputs, output)}`
      }
      process={readWords}
      verb={{ action: 'Read', working: 'Reading' }}
      steps={serverSteps('Reading the words')}
      resultNoun="file"
      serverNotice={serverNotice}
    />
  );
}

function OcrFields({ value, onChange }: ToolOptionsProps<OcrOptions>) {
  return (
    <>
      <Select
        label="Language of the scan"
        help="Choose one language if you can. It’s more accurate."
        options={languages}
        value={value.language}
        onValueChange={(language) => onChange({ ...value, language })}
      />
      <Select
        label="Save as"
        options={outputs}
        value={value.output}
        onValueChange={(output) => onChange({ ...value, output })}
      />
    </>
  );
}

function labelOf(options: typeof languages, value: string) {
  return options.find((option) => option.value === value)?.label;
}

async function readWords(files: File[], options: OcrOptions, job: ToolJob): Promise<File> {
  const result = await runServerJob({ tool: slug, options, files, showsPercent: true }, job);
  return options.output === 'text'
    ? new File([result], swapExtension(files[0].name, 'txt'), { type: 'text/plain' })
    : new File([result], swapExtension(files[0].name, 'pdf', '-searchable'), {
        type: 'application/pdf',
      });
}
