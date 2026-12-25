import { degrees, PDFDocument, StandardFonts } from 'pdf-lib';
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { expect, it } from 'vitest';
import { addWords } from './add-words';

/** Twice as large as the page that it goes on, as from a sharper picture. */
async function makeLayer(width: number, height: number): Promise<Blob> {
  const document = await PDFDocument.create();
  const page = document.addPage([width * 2, height * 2]);
  page.drawText('Invoice', {
    ...{ x: 40, y: height * 2 - 100, size: 20 },
    font: await document.embedFont(StandardFonts.Helvetica),
  });
  return new Blob([Uint8Array.from(await document.save())]);
}

it.each([0, 90, 180, 270])('puts the words in their place on a page turned by %d', async (turn) => {
  const document = await PDFDocument.create();
  document.addPage();
  const page = document.addPage([400, 600]);
  page.setCropBox(50, 60, 300, 500);
  page.setRotation(degrees(turn));
  const file = new File([Uint8Array.from(await document.save())], 'scan.pdf');
  const [width, height] = turn % 180 === 0 ? [300, 500] : [500, 300];

  const result = await addWords(file, [{ page: 1, pdf: await makeLayer(width, height) }], () => {});
  expect(result.name).toBe('scan-searchable.pdf');
  const task = getDocument({
    data: new Uint8Array(await result.arrayBuffer()),
    verbosity: VerbosityLevel.ERRORS,
  });
  const opened = await task.promise;
  expect((await (await opened.getPage(1)).getTextContent()).items).toEqual([]);
  const read = await opened.getPage(2);
  const [item] = (await read.getTextContent()).items;
  if (!('str' in item)) throw new Error('No text');
  const [a, b, c, d, e, f] = read.getViewport({ scale: 1 }).transform as number[];
  const [ia, ib, , , ie, jf] = item.transform as number[];
  expect(item.str).toBe('Invoice');
  // From the top left of the page as it's shown, and running to the right.
  expect([a * ie + c * jf + e, b * ie + d * jf + f].map(Math.round)).toEqual([20, 50]);
  expect([a * ia + c * ib, b * ia + d * ib].map((value) => Math.round(value) + 0)).toEqual([10, 0]);
  await task.destroy();
});
