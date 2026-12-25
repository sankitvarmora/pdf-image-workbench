'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { ocrLanguages } from '@/lib/ocr/read-words';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { ocrSteps, readScan, type OcrOptions } from './read-scan';

const outputs = [
  { value: 'pdf', label: 'PDF you can search' },
  { value: 'text', label: 'Text only' },
];

export function OcrPdf() {
  return (
    <ToolPage
      tool={getTool('ocr-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Options={OcrFields}
      defaultOptions={{ language: 'en+hi', output: 'pdf' }}
      describeOptions={({ language, output }) =>
        `${labelOf(ocrLanguages, language)}, ${labelOf(outputs, output)}`
      }
      process={([file], options, job) => readScan(file, options, job)}
      verb={{ action: 'Read', working: 'Reading' }}
      steps={ocrSteps}
      resultNoun="file"
    />
  );
}

function OcrFields({ value, onChange }: ToolOptionsProps<OcrOptions>) {
  return (
    <>
      <Select
        label="Language of the scan"
        help="Choose one language if you can. It’s more accurate."
        options={ocrLanguages}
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

function labelOf(options: typeof ocrLanguages, value: string) {
  return options.find((option) => option.value === value)?.label;
}
