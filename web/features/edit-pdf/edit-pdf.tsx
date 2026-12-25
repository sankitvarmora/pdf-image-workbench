'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { noItems, type PageItems } from './items';
import { PdfEditor } from './page-editor';
import type { WriteInput } from './write.worker';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';

export function EditPdf() {
  return (
    <ToolPage<PageItems>
      tool={getTool('edit-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Editor={PdfEditor}
      defaultOptions={noItems}
      checkOptions={({ items }) =>
        items.some((item) => item.type !== 'text' || item.text.trim())
          ? undefined
          : 'Add something first.'
      }
      process={([file], { items }, job) =>
        runWorker<WriteInput, File>(
          new Worker(new URL('./write.worker.ts', import.meta.url), { type: 'module' }),
          // A text that was never typed has nothing to write.
          {
            file,
            items: items.filter((item) => item.type !== 'text' || item.text.trim()),
            ending: '-edited',
          },
          job,
        )
      }
      verb={{ action: 'Edit', working: 'Saving your changes' }}
      steps={['Writing on the pages']}
      resultNoun="PDF"
    />
  );
}
