'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { noItems, type PageItems } from '@/features/edit-pdf/items';
import { PdfSigner } from '@/features/edit-pdf/page-editor';
import type { WriteInput } from '@/features/edit-pdf/write.worker';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';

export function SignPdf() {
  return (
    <ToolPage<PageItems>
      tool={getTool('sign-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Editor={PdfSigner}
      defaultOptions={noItems}
      checkOptions={({ items }) =>
        items.some((item) => item.type !== 'text' || item.text.trim())
          ? undefined
          : 'Add your signature first.'
      }
      process={([file], { items }, job) =>
        runWorker<WriteInput, File>(
          new Worker(new URL('../edit-pdf/write.worker.ts', import.meta.url), { type: 'module' }),
          // A text that was never typed has nothing to write.
          {
            file,
            items: items.filter((item) => item.type !== 'text' || item.text.trim()),
            ending: '-signed',
          },
          job,
        )
      }
      verb={{ action: 'Sign', working: 'Signing' }}
      steps={['Writing on the pages']}
      resultNoun="PDF"
    />
  );
}
