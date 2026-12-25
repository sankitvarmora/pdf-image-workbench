import { PDFDocument, PDFObjectCopier, PDFPageEmbedder } from 'pdf-lib';
import { removeUnused } from '@/features/compress-pdf/clean-up';
import { swapExtension } from '@/lib/file-name';
import { drawOnPage, numbers } from '@/lib/pdf/draw-on-page';
import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';

export interface WordLayer {
  /** Counted from 0. */
  page: number;
  /** A PDF with one page that has only invisible words. */
  pdf: Blob;
}

/** Puts the words on the pages they came from, where nobody sees them but anyone can select them. */
export async function addWords(
  file: File,
  layers: readonly WordLayer[],
  onProgress: ToolJob['onProgress'],
): Promise<File> {
  try {
    const { context, pages } = await openPdf(await readBytes(file));
    for (const { page, pdf } of layers) {
      const layer = await PDFDocument.load(await pdf.arrayBuffer());
      const words = PDFObjectCopier.for(layer.context, context).copy(layer.getPage(0).node);
      const embedder = await PDFPageEmbedder.for(words);
      const ref = await embedder.embedIntoContext(context);
      await drawOnPage(context, pages[page], async (resources, { width, height }) => {
        const scale = [width / embedder.width, 0, 0, height / embedder.height, 0, 0];
        return `${numbers(scale)} cm ${resources.add('XObject', ref)} Do`;
      });
    }
    onProgress({ percent: 98 });
    removeUnused(context);
    const result = new PdfWriter(context).finish();
    return new File([result], swapExtension(file.name, 'pdf', '-searchable'), {
      type: 'application/pdf',
    });
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(
      isOutOfMemory(error)
        ? 'This file is too big for this device. Try a smaller one, or use a computer.'
        : "This file is damaged and can't be used. Choose another file.",
    );
  }
}
