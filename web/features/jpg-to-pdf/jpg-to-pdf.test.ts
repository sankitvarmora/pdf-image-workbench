import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { makePdf, placePicture, type PdfPicture } from './jpg-to-pdf';

const sample = (name: string) =>
  new File(
    [new Uint8Array(readFileSync(new URL(`../../../test-files/image/${name}`, import.meta.url)))],
    name,
  );

describe('placePicture', () => {
  it('turns the A4 page for a wide picture, and centers it', () => {
    const { page, box } = placePicture(
      { width: 2000, height: 1000 },
      { pageSize: 'a4', border: true },
    );
    expect(page.width).toBeGreaterThan(page.height);
    expect(box.x).toBeCloseTo(36);
    expect(box.width / box.height).toBeCloseTo(2);
    expect(box.y * 2 + box.height).toBeCloseTo(page.height);
  });

  it('makes the page as large as the picture', () => {
    const { page, box } = placePicture(
      { width: 960, height: 480 },
      { pageSize: 'picture', border: false },
    );
    expect(page).toEqual({ width: 720, height: 360 });
    expect(box).toEqual({ x: 0, y: 0, width: 720, height: 360 });
  });
});

it('redraws only what a PDF can’t hold as it is', async () => {
  const picture: PdfPicture = {
    ...{ width: 1, height: 1, components: 3, kind: 'jpeg' },
    bytes: new Uint8Array(1),
  };
  const redraw = vi.fn<(file: File) => Promise<PdfPicture>>(() => Promise.resolve(picture));
  const files = ['normal.jpg', 'turned.jpg', 'corners.png'].map(sample);
  const pdf = await makePdf(files, { pageSize: 'a4', border: false }, redraw, () => {});
  expect(redraw.mock.calls.map(([file]) => file.name)).toEqual(['turned.jpg', 'corners.png']);
  const document = await PDFDocument.load(await pdf.arrayBuffer(), { updateMetadata: false });
  expect(document.getPageCount()).toBe(3);
});
