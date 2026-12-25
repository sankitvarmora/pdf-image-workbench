import { PDFDict, PDFName, type PDFContext, type PDFRef } from 'pdf-lib';
import { asNumber, childDict } from '@/lib/pdf/pdf-objects';
import { wrapContent } from '@/lib/pdf/page-size';
import { visibleBox } from '@/lib/pdf/source-pdf';

const fontName = 'PageNumberFont';
/** Every digit in Helvetica has this width, as a share of the font size. */
const digitWidth = 0.556;

/** Every PDF reader has Helvetica, so it needn't be embedded. */
export function addNumberFont(context: PDFContext): PDFRef {
  return context.register(
    context.obj({
      Type: 'Font',
      Subtype: 'Type1',
      BaseFont: 'Helvetica',
      Encoding: 'WinAnsiEncoding',
    }),
  );
}

/** Writes the number at the bottom centre of the page, as people see it. */
export function addPageNumber(page: PDFDict, number: number, font: PDFRef) {
  const { context } = page;
  const box = visibleBox(context, (key) => page.get(key));
  const turn = (((asNumber(context, page.get(PDFName.of('Rotate'))) ?? 0) % 360) + 360) % 360;

  // 10pt on A4, and in proportion on other sizes, so it's readable when the page is on screen.
  const size = Math.max(5, Math.min(box.width, box.height) / 59.5);
  const margin = size * 2.4;
  const half = (String(number).length * digitWidth * size) / 2;
  const middleX = box.x + box.width / 2;
  const middleY = box.y + box.height / 2;
  const right = box.x + box.width;
  const top = box.y + box.height;
  // The direction of the text and its start, for each way the page can be turned.
  const matrix = {
    0: [1, 0, 0, 1, middleX - half, box.y + margin],
    90: [0, 1, -1, 0, right - margin, middleY - half],
    180: [-1, 0, 0, -1, middleX + half, top - margin],
    270: [0, -1, 1, 0, box.x + margin, middleY + half],
  }[turn] ?? [1, 0, 0, 1, middleX - half, box.y + margin];

  // White behind the number, so it can be read on photos and dark pages.
  const plate = [-size * 0.4, -size * 0.35, half * 2 + size * 0.8, size * 1.4];
  const numbers = (values: number[]) => values.map((value) => +value.toFixed(3)).join(' ');

  addFont(page, font);
  wrapContent(
    page,
    'q\n',
    `\nQ\nq ${numbers(matrix)} cm 1 g ${numbers(plate)} re f ` +
      `0 g BT /${fontName} ${numbers([size])} Tf (${number}) Tj ET Q\n`,
  );
}

function addFont(page: PDFDict, font: PDFRef) {
  // Copies, because pages often share these.
  const resources = cloneDict(page.context, childDict(page, 'Resources'));
  const fonts = cloneDict(page.context, childDict(resources, 'Font'));
  fonts.set(PDFName.of(fontName), font);
  resources.set(PDFName.of('Font'), fonts);
  page.set(PDFName.of('Resources'), resources);
}

function cloneDict(context: PDFContext, dict: PDFDict | undefined): PDFDict {
  return dict ? dict.clone() : PDFDict.withContext(context);
}
