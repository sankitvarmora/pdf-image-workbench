import { strFromU8, unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { getDocument, OPS, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, type Result } from './tool';

// Opens the files that the tools made. Each check fails if the file isn't valid.

export interface Pdf {
  /** The text of each page. */
  pages: string[];
  /** Width and height of each page, in points. */
  sizes: [number, number][];
  /** How many are drawn. All of them could be decoded. */
  pictures: number;
  hasBookmarks: boolean;
}

/** Reads a PDF with two libraries, because each forgives other mistakes. */
export async function readPdf({ bytes }: Result): Promise<Pdf> {
  expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
  expect(Buffer.from(bytes.subarray(-32)).toString()).toContain('%%EOF');
  const copy = await PDFDocument.load(bytes, { throwOnInvalidObject: true });

  const task = getDocument({
    data: new Uint8Array(bytes),
    stopAtErrors: true,
    useSystemFonts: false,
    verbosity: VerbosityLevel.ERRORS,
  });
  try {
    const document = await task.promise;
    expect(document.numPages).toBe(copy.getPageCount());
    const pdf: Pdf = {
      pages: [],
      sizes: [],
      pictures: 0,
      hasBookmarks: Boolean(await document.getOutline()),
    };
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      pdf.pages.push(
        items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
          .join('')
          .normalize(),
      );
      const { width, height } = page.getViewport({ scale: 1 });
      pdf.sizes.push([Math.round(width), Math.round(height)]);
      const { fnArray, argsArray } = await page.getOperatorList();
      for (const [index, operation] of fnArray.entries()) {
        if (operation !== OPS.paintImageXObject) continue;
        const [id] = argsArray[index] as [string];
        const store = id.startsWith('g_') ? page.commonObjs : page.objs;
        const picture = await new Promise((resolve) => store.get(id, resolve));
        expect(picture, `picture on page ${number}`).toBeTruthy();
        pdf.pictures++;
      }
      page.cleanup();
    }
    return pdf;
  } finally {
    await task.destroy();
  }
}

/** Where a text starts on the first page as it's shown, in points from the top left. */
export async function findText({ bytes }: Result, wanted: string): Promise<[number, number]> {
  const task = getDocument({ data: new Uint8Array(bytes), verbosity: VerbosityLevel.ERRORS });
  try {
    const page = await (await task.promise).getPage(1);
    const { items } = await page.getTextContent();
    const item = items.find((other) => 'str' in other && other.str === wanted);
    if (!item || !('transform' in item)) throw new Error(`The page has no "${wanted}"`);
    const [, , , , x, y] = item.transform as number[];
    return page.getViewport({ scale: 1 }).convertToViewportPoint(x, y) as [number, number];
  } finally {
    await task.destroy();
  }
}

/** Unpacks a Word file, which also checks that the ZIP is whole, and returns its text. */
export function readDocx({ bytes }: Result): string {
  const parts = unzipSync(bytes);
  expect(Object.keys(parts)).toEqual(
    expect.arrayContaining(['[Content_Types].xml', '_rels/.rels', 'word/document.xml']),
  );
  const xml = strFromU8(parts['word/document.xml']);
  expect(xml.trimEnd()).toMatch(/<\/w:document>$/);
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .normalize();
}
