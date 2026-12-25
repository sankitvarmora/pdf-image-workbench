import { degrees, PDFDocument, PDFName, type PDFDict } from 'pdf-lib';
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it, vi } from 'vitest';
import { pageSpace } from '@/lib/pdf/draw-on-page';
import { baseline, inkFrom, itemPath, resizeItem, smoothLine, type PageItem } from './items';
import { writeItems } from './write-items';

const text: PageItem = {
  ...{ id: 'item-1', type: 'text', page: 0, text: 'Meena (1)', size: 20, color: '#c41a1a' },
  ...{ x: 30, y: 40, width: 90, height: 24 },
};
const noPicture = () => Promise.reject(new Error('Not needed'));

async function makeFile(rotate: number) {
  const document = await PDFDocument.create();
  const page = document.addPage([400, 600]);
  page.drawText('Old text', { x: 100, y: 500 });
  // The page starts somewhere else than 0, 0, as after a crop.
  page.setCropBox(50, 60, 300, 500);
  page.setRotation(degrees(rotate));
  return new File([Uint8Array.from(await document.save())], 'form.pdf');
}

/** Where a text is on the page as it's shown, from the top left, and which way it runs. */
async function find(file: File, wanted: string) {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    verbosity: VerbosityLevel.ERRORS,
  });
  try {
    const page = await (await task.promise).getPage(1);
    const { items } = await page.getTextContent();
    const item = items.find((other) => 'str' in other && other.str === wanted);
    if (!item || !('transform' in item)) throw new Error(`No ${wanted}`);
    const [a, b, c, d, e, f] = page.getViewport({ scale: 1 }).transform as number[];
    const [ia, ib, , , ie, jf] = item.transform as number[];
    return {
      at: [a * ie + c * jf + e, b * ie + d * jf + f].map(Math.round),
      // Without -0.
      direction: [a * ia + c * ib, b * ia + d * ib].map((value) => Math.round(value) + 0),
    };
  } finally {
    await task.destroy();
  }
}

describe('writeItems', () => {
  it.each([0, 90, 180, 270])('puts text where it was on a page turned by %d', async (rotate) => {
    const result = await writeItems(await makeFile(rotate), [text], '-edited', noPicture, () => {});
    expect(result.name).toBe('form-edited.pdf');
    expect(await find(result, 'Meena (1)')).toEqual({
      at: [30, Math.round(40 + baseline * 20)],
      // It runs to the right for the reader, however the page is turned.
      direction: [20, 0],
    });
    await find(result, 'Old text');
  });

  it('makes a picture of text that the font can’t write', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const draw = vi.fn(() => Promise.resolve(new Uint8Array(png)));
    const items = [text, { ...text, text: 'नमस्ते' }];
    await writeItems(await makeFile(0), items, '', draw, () => {});
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it('writes to only one of two pages that share their fonts', async () => {
    const document = await PDFDocument.create();
    const pages = [document.addPage(), document.addPage()];
    pages[0].drawText('One');
    pages[1].node.set(
      PDFName.of('Resources'),
      pages[0].node.get(PDFName.of('Resources')) as PDFDict,
    );
    const file = new File([Uint8Array.from(await document.save())], 'two.pdf');
    const result = await writeItems(file, [text], '', noPicture, () => {});
    const [first, second] = (await PDFDocument.load(await result.arrayBuffer())).getPages();
    expect(`${first.node.Resources()}`).toContain('Added1');
    expect(`${second.node.Resources()}`).not.toContain('Added1');
  });

  it('counts in the units of the page', () => {
    const box = { x: 0, y: 0, width: 100, height: 200 };
    expect(pageSpace(box, 0, 2)).toEqual({
      matrix: [0.5, 0, 0, 0.5, 0, 0],
      width: 200,
      height: 400,
    });
    expect(pageSpace(box, -90)).toEqual(pageSpace(box, 270));
  });
});

describe('items', () => {
  it('keeps a drawing in its place', () => {
    const { frame, strokes } = inkFrom([[[10, 20], [30, 60]], [[20, 20]]]); // prettier-ignore
    expect(frame).toEqual({ x: 10, y: 20, width: 20, height: 40 });
    expect(strokes).toEqual([[[0, 0], [1, 1]], [[0.5, 0]]]); // prettier-ignore
    // A dot has no size, and mustn't be divided by 0.
    expect(inkFrom([[[5, 5]]]).strokes).toEqual([[[0, 0]]]);
  });

  it('draws a line through all points', () => {
    const line = smoothLine([[0, 0], [10, 0], [20, 10]]); // prettier-ignore
    expect(line).toHaveLength(3);
    expect(line.at(-1)?.slice(-2)).toEqual([20, 10]);
  });

  it('draws an arrow to where the pointer went', () => {
    const arrow = itemPath({
      ...{ id: '', type: 'shape', shape: 'arrow', page: 0, color: '#000000', thickness: 2 },
      ...{ x: 0, y: 0, width: 100, height: 50, flipX: true },
    });
    expect(arrow.slice(0, 2)).toEqual([['M', 100, 0], ['L', 0, 50]]); // prettier-ignore
  });

  it('makes the letters larger with their box', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    const larger = resizeItem(text, { ...text, height: 48 });
    expect(larger).toMatchObject({ size: 40, x: 30, height: 48 });
    vi.unstubAllGlobals();
  });
});
