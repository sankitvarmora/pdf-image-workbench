import type { PdfDocument } from '@/lib/pdf/read-pdf';
import { maxOcrPixels, ocrDpi } from './read-words';

/** A page with fewer letters is still a scan. Scanner apps print their name on each page. */
const minPageLetters = 50;

/** The text that a page has already. Empty for a scan. */
export async function textOfPage(document: PdfDocument, index: number): Promise<string> {
  const page = await document.getPage(index + 1);
  const { items } = await page.getTextContent();
  page.cleanup();
  const text = items
    .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
    .join('')
    .trim();
  return (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= minPageLetters ? text : '';
}

/** Draws a page large enough to read its words. */
export async function drawPage(document: PdfDocument, index: number, canvas: HTMLCanvasElement) {
  const page = await document.getPage(index + 1);
  const { width, height } = page.getViewport({ scale: 1 });
  const scale = Math.min(ocrDpi / 72, Math.sqrt(maxOcrPixels / (width * height)));
  const viewport = page.getViewport({ scale });
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvas, viewport, intent: 'print' }).promise;
  page.cleanup();
}
