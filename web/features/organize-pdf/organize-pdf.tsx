'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { readPdf } from '@/lib/pdf/read-pdf';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import { limits } from '@/src/config/limits';
import type { OrganizeInput } from './organize.worker';
import { PageOrganizer } from './page-organizer';
import type { OrganizeOptions } from './pages';

export function OrganizePdf() {
  return (
    <ToolPage<OrganizeOptions>
      tool={getTool('organize-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDF"
      maxFiles={1}
      readFile={readPdf}
      Editor={PageOrganizer}
      defaultOptions={{}}
      checkOptions={({ pages }) => {
        if (!pages) return 'Move, turn or delete a page first.';
        if (pages.length === 0) return 'Keep at least one page.';
        return pages.length > limits.maxPages
          ? `A PDF can have up to ${limits.maxPages} pages.`
          : undefined;
      }}
      process={([file], { pages = [] }, job) =>
        runWorker<OrganizeInput, File>(
          new Worker(new URL('./organize.worker.ts', import.meta.url), { type: 'module' }),
          { file, pages },
          job,
        )
      }
      verb={{ action: 'Organize', working: 'Saving your pages' }}
      steps={['Copying the pages']}
      resultNoun="PDF"
    />
  );
}
