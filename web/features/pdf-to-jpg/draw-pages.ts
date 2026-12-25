import { swapExtension } from '@/lib/file-name';
import { withPdf } from '@/lib/pdf/read-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import { zipFiles } from '@/lib/zip';

export interface DrawSettings {
  type: 'image/jpeg' | 'image/png';
  /** Pixels in an inch of the page. */
  dpi: number;
  /** Counted from 0. All pages without it. */
  pages?: readonly number[];
}

/** iPhones can't draw more in one picture. */
const maxPixels = 16_000_000;
const jpegQuality = 0.92;

export const drawScale = (page: { width: number; height: number }, dpi: number) =>
  Math.min(dpi / 72, Math.sqrt(maxPixels / (page.width * page.height)));

/** Runs on the page, because PDF.js starts workers of its own. */
export function drawPages(
  file: File,
  { type, dpi, pages }: DrawSettings,
  { signal, onProgress }: ToolJob,
): Promise<File> {
  const extension = type === 'image/png' ? 'png' : 'jpg';
  onProgress({ step: 0, percent: 0 });
  return withPdf(file, async (document) => {
    const chosen = pages ?? Array.from({ length: document.numPages }, (_, index) => index);
    const pictures: File[] = [];
    // One canvas for all pages, so a phone needn't make room each time.
    const canvas = window.document.createElement('canvas');
    try {
      for (const [index, pageIndex] of chosen.entries()) {
        signal.throwIfAborted();
        const page = await document.getPage(pageIndex + 1);
        const viewport = page.getViewport({
          scale: drawScale(page.getViewport({ scale: 1 }), dpi),
        });
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const drawing = page.render({ canvas, viewport, intent: 'print' });
        const stop = () => drawing.cancel();
        signal.addEventListener('abort', stop, { once: true });
        await drawing.promise.finally(() => signal.removeEventListener('abort', stop));
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, type, jpegQuality),
        );
        if (!blob) {
          throw new ToolError('This page is too large for this device. Choose a lower quality.');
        }
        const name = swapExtension(file.name, extension, `-page-${pageIndex + 1}`);
        pictures.push(new File([blob], name, { type }));
        page.cleanup();
        onProgress({ percent: ((index + 1) / chosen.length) * 100 });
      }
    } finally {
      canvas.width = 0;
    }
    return pictures.length === 1
      ? pictures[0]
      : zipFiles(pictures, swapExtension(file.name, 'zip', '-pictures'));
  });
}
