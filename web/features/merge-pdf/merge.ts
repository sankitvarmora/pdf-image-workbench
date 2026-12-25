import { PDFDocument, PDFName, PDFNumber, type PDFDict } from 'pdf-lib';
import { siteName } from '@/lib/site';
import { ToolError, type ToolProgress } from '@/lib/tool-job';
import { copyBookmarks, writeBookmarks } from '@/lib/pdf/bookmarks';
import { FormMerger } from '@/lib/pdf/forms';
import { LayerMerger } from '@/lib/pdf/layers';
import { PageCopier } from '@/lib/pdf/page-copier';
import { addNumberFont, addPageNumber } from './page-numbers';
import { resizePage } from '@/lib/pdf/page-size';
import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';

export interface MergeSettings {
  pageSize: 'original' | 'a4';
  keepBookmarks: boolean;
  addPageNumbers: boolean;
}

/** The share of the bar for copying. Writing the file is the rest. */
const copyPercent = 90;

/** Joins PDFs in the order given. Runs in merge.worker.ts. */
export async function mergeFiles(
  files: readonly File[],
  settings: MergeSettings,
  onProgress: (progress: ToolProgress) => void,
): Promise<Blob> {
  const output = await PDFDocument.create({ updateMetadata: false });
  output.setProducer(siteName);
  output.setCreationDate(new Date());
  const { context, catalog } = output;

  const bookmarks: ReturnType<typeof copyBookmarks> = [];
  const forms = new FormMerger(context);
  const layers = new LayerMerger(context);
  const numberFont = settings.addPageNumbers ? addNumberFont(context) : undefined;

  const writer = new PdfWriter(context);

  // Pages go straight into the page tree. pdf-lib's addPage gets slow after thousands.
  const pageTree = catalog.Pages();
  const pageTreeRef = catalog.get(PDFName.of('Pages'));
  const pageList = pageTree.Kids();

  function addFile(copier: PageCopier) {
    if (settings.keepBookmarks) bookmarks.push(...copyBookmarks(copier));
    forms.add(copier);
    layers.add(copier);
    copier.finish();

    const moved = new Set<PDFDict>();
    for (const { ref, dict, placement } of copier.pages) {
      if (placement) resizePage(dict, placement, moved);
      pageList.push(ref);
      if (numberFont) addPageNumber(dict, pageList.size(), numberFont);
      if (pageTreeRef) dict.set(PDFName.of('Parent'), pageTreeRef);
    }
    writer.flushStreams();
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  let doneSize = 0;
  onProgress({ step: 0, percent: 0 });
  try {
    // One at a time, so only one original is in memory.
    for (const file of files) {
      const bytes = await readBytes(file);
      try {
        addFile(
          new PageCopier(await openPdf(bytes), context, { makeA4: settings.pageSize === 'a4' }),
        );
      } catch (error) {
        throw isOutOfMemory(error) ? error : cannotMerge(file, error);
      }
      doneSize += file.size;
      onProgress({ percent: (doneSize / totalSize) * copyPercent });
    }

    onProgress({ step: 1 });
    pageTree.set(PDFName.of('Count'), PDFNumber.of(pageList.size()));
    writeBookmarks(context, catalog, bookmarks);
    forms.write(catalog);
    layers.write(catalog);
    return writer.finish();
  } catch (error) {
    if (!isOutOfMemory(error)) throw error;
    throw new ToolError(
      'These files are too big to merge together on this device. Try again with fewer files.',
    );
  }
}

function cannotMerge(file: File, error: unknown): ToolError {
  // By its message, because pdf-lib's error classes don't work with instanceof.
  const isLocked = error instanceof Error && error.message.includes('is encrypted');
  return new ToolError(
    isLocked
      ? `${file.name} has a password. Unlock it first, or remove it, then try again.`
      : `${file.name} is damaged and can't be merged. Remove it, then try again.`,
  );
}
