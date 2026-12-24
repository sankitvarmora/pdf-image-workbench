'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { swapExtension } from '@/lib/file-name';
import { readPdf } from '@/lib/pdf/read-pdf';
import { runServerJob, serverNotice, serverSteps } from '@/lib/server-job';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';

const slug = 'pdf-to-word';

export function PdfToWord() {
  return (
    <ToolPage
      tool={getTool(slug)}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      // True for how LibreOffice reads a PDF. See ADR-1 in docs/ARCHITECTURE.md.
      help="PDF. Best for English. Hindi and other Indian scripts can come out wrong."
      maxFiles={1}
      readFile={readPdf}
      defaultOptions={{}}
      process={convertToWord}
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={serverSteps('Converting to Word')}
      resultNoun="Word file"
      serverNotice={serverNotice}
    />
  );
}

async function convertToWord(files: File[], _options: object, job: ToolJob): Promise<File> {
  const document = await runServerJob({ tool: slug, files }, job);
  return new File([document], swapExtension(files[0].name, 'docx'), {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
