'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Input } from '@/components/ui/input';
import { Toggle } from '@/components/ui/toggle';
import { formatBytes } from '@/lib/format';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';

// Looks like Merge PDF, so it can be compared with docs/designs/tool-page-*.png, but only
// gives back the first file.

interface DummyOptions {
  name: string;
  fail: boolean;
}

const steps = ['Reading the pages', 'Copying the first file', 'Writing the new file'];

export function DummyTool() {
  return (
    <ToolPage
      tool={getTool('merge-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDFs"
      maxFiles={8}
      reorderable
      readFile={readFile}
      Options={DummyOptionsFields}
      defaultOptions={{ name: 'merged', fail: false }}
      describeOptions={(options) => `${options.name}.pdf`}
      process={returnFirstFile}
      verb={{ action: 'Merge', working: 'Merging' }}
      steps={steps}
      resultNoun="PDF"
      describeResult={(input, output) => ({
        headline: 'Same file',
        before: formatBytes(input[0].size),
        after: formatBytes(output.size),
      })}
    />
  );
}

function DummyOptionsFields({ value, onChange }: ToolOptionsProps<DummyOptions>) {
  return (
    <>
      <Input
        label="Save as"
        suffix=".pdf"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value })}
      />
      <Toggle
        label="Fail on purpose"
        help="Shows the error state"
        checked={value.fail}
        onCheckedChange={(fail) => onChange({ ...value, fail })}
      />
    </>
  );
}

async function returnFirstFile(files: File[], options: DummyOptions, job: ToolJob) {
  for (let percent = 0; percent < 100; percent += 10) {
    job.onProgress({ percent, step: Math.floor(percent / 34) });
    await new Promise((resolve) => setTimeout(resolve, 150));
    job.signal.throwIfAborted();
    if (options.fail && percent >= 60) {
      throw new ToolError('This is a test. Turn off "Fail on purpose", then try again.');
    }
  }
  return new File([files[0]], `${options.name || 'merged'}.pdf`, { type: files[0].type });
}

/** Counts pages well enough for simple PDFs. Real tools will use PDF.js. */
async function readFile(file: File) {
  const text = await file.text();
  if (!text.startsWith('%PDF-')) throw new Error('Not a PDF');
  return { pages: text.match(/\/Type\s*\/Page\b/g)?.length };
}
