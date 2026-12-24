'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { swapExtension } from '@/lib/file-name';
import { runServerJob, serverNotice, serverSteps } from '@/lib/server-job';
import type { ToolJob } from '@/lib/tool-job';
import { getTool } from '@/lib/tools';

const officeType = 'application/vnd.openxmlformats-officedocument';

const kinds = {
  'word-to-pdf': {
    accept: `.docx,.doc,${officeType}.wordprocessingml.document,application/msword`,
    acceptLabel: 'Word files (DOCX or DOC)',
  },
  'excel-to-pdf': {
    accept: `.xlsx,.xls,${officeType}.spreadsheetml.sheet,application/vnd.ms-excel`,
    acceptLabel: 'Excel files (XLSX or XLS)',
  },
  'powerpoint-to-pdf': {
    accept: `.pptx,.ppt,${officeType}.presentationml.presentation,application/vnd.ms-powerpoint`,
    acceptLabel: 'PowerPoint files (PPTX or PPT)',
  },
};

/** Word, Excel and PowerPoint to PDF. They differ only in the files they take. */
export function OfficeToPdf({ slug }: { slug: keyof typeof kinds }) {
  return (
    <ToolPage
      tool={getTool(slug)}
      {...kinds[slug]}
      fileNoun="file"
      maxFiles={1}
      defaultOptions={{}}
      process={async (files: File[], _options: object, job: ToolJob) => {
        const pdf = await runServerJob({ tool: slug, files }, job);
        return new File([pdf], swapExtension(files[0].name, 'pdf'), { type: 'application/pdf' });
      }}
      verb={{ action: 'Convert', working: 'Converting' }}
      steps={serverSteps('Converting to PDF')}
      resultNoun="PDF"
      serverNotice={serverNotice}
    />
  );
}
