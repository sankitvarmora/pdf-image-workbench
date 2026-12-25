import { degrees, PDFDocument, PDFName } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { organizeFile } from './organize';
import { addBlank, pagesOf, removePages, repeatPages, turnPages } from './pages';

const start = pagesOf({}, 3);
const [first, second, third] = start.map(({ id }) => id);
const places = (pages: typeof start) =>
  pages.map(({ index, isBlank }) => (isBlank ? 'blank' : index + 1));

describe('the list of pages', () => {
  it('copies, deletes and adds pages', () => {
    const repeated = repeatPages(start, new Set([first, third]));
    expect(places(repeated)).toEqual([1, 1, 2, 3, 3]);
    expect(new Set(repeated.map(({ id }) => id)).size).toBe(5);
    expect(places(removePages(repeated, new Set([second, third])))).toEqual([1, 1, 3]);
    expect(places(addBlank(start, new Set([first])))).toEqual([1, 'blank', 2, 3]);
    expect(places(addBlank(start, new Set()))).toEqual([1, 2, 3, 'blank']);
    expect(places(addBlank([], new Set()))).toEqual(['blank']);
  });

  it('turns only the chosen pages', () => {
    const turned = turnPages(start, new Set([second]), -90);
    expect(turned.map(({ turn }) => turn)).toEqual([0, -90, 0]);
  });
});

it('writes the pages in their new order', async () => {
  const document = await PDFDocument.create();
  for (const width of [100, 200, 300]) document.addPage([width, 500]);
  document.getPage(1).setRotation(degrees(270));
  const file = new File([Uint8Array.from(await document.save())], 'three.pdf');

  const result = await organizeFile(
    file,
    [{ index: 2 }, { index: 1, turn: 90 }, { index: 1, isBlank: true }, { index: 2, turn: -90 }],
    () => {},
  );
  expect(result.name).toBe('three-organized.pdf');
  const pages = (await PDFDocument.load(await result.arrayBuffer())).getPages();
  expect(pages.map((page) => page.getWidth())).toEqual([300, 200, 200, 300]);
  expect(pages.map((page) => page.getRotation().angle)).toEqual([0, 0, 270, 270]);
  expect(pages[2].node.get(PDFName.of('Contents'))).toBeUndefined();
});
