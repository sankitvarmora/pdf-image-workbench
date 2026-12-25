'use client';

import { ToolPage, type ToolOptionsProps } from '@/components/tool-page/tool-page';
import { Select } from '@/components/ui/select';
import { swapExtension } from '@/lib/file-name';
import { runServerJob, serverNotice, serverSteps } from '@/lib/server-job';
import { getTool } from '@/lib/tools';

const slug = 'html-to-pdf';

interface PageOptions {
  paper: string;
  direction: string;
}

const papers = [
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'US Letter' },
];
const directions = [
  { value: 'upright', label: 'Upright' },
  { value: 'sideways', label: 'Sideways', help: 'For wide tables.' },
];

export function HtmlToPdf() {
  return (
    <ToolPage<PageOptions>
      tool={getTool(slug)}
      accept=".html,.htm,.mhtml,.mht,text/html,multipart/related,application/x-mimearchive"
      acceptLabel="Saved web pages (HTML or MHTML)"
      fileNoun="file"
      maxFiles={1}
      Options={PageFields}
      defaultOptions={{ paper: 'a4', direction: 'upright' }}
      describeOptions={({ paper, direction }) =>
        [papers, directions]
          .map((list) => list.find(({ value }) => value === paper || value === direction)?.label)
          .join(', ')
      }
      process={async ([file], { paper, direction }, job) => {
        const options = { paper, landscape: direction === 'sideways' };
        const pdf = await runServerJob({ tool: slug, options, files: [file] }, job);
        return new File([pdf], swapExtension(file.name, 'pdf'), { type: 'application/pdf' });
      }}
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={serverSteps('Converting to PDF')}
      resultNoun="PDF"
      serverNotice={serverNotice}
    />
  );
}

function PageFields({ value, onChange }: ToolOptionsProps<PageOptions>) {
  return (
    <>
      <Select
        label="Paper size"
        options={papers}
        value={value.paper}
        onValueChange={(paper) => onChange({ ...value, paper })}
      />
      <Select
        label="Which way up"
        help={directions.find((option) => option.value === value.direction)?.help}
        options={directions}
        value={value.direction}
        onValueChange={(direction) => onChange({ ...value, direction })}
      />
    </>
  );
}
