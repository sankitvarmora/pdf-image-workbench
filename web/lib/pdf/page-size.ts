import { PDFArray, PDFDict, PDFName, PDFNumber, type PDFContext } from 'pdf-lib';
import { asArray, asNumber, childItems } from '@/lib/pdf/pdf-objects';
import type { Box } from '@/lib/pdf/source-pdf';

/** Moves and scales a page's content: new = old × scale + shift. */
export interface Placement {
  scale: number;
  shiftX: number;
  shiftY: number;
  /** The part of the old page to show. */
  box: Box;
  /** The new page. */
  width: number;
  height: number;
}

const a4 = { short: 595.28, long: 841.89 };

export const placeX = ({ scale, shiftX }: Placement, x: number) => x * scale + shiftX;
export const placeY = ({ scale, shiftY }: Placement, y: number) => y * scale + shiftY;

/** Fits a page on A4, centred, with the long side where it was. */
export function placeOnA4(box: Box): Placement {
  const wide = box.width > box.height;
  const width = wide ? a4.long : a4.short;
  const height = wide ? a4.short : a4.long;
  const scale = Math.min(width / box.width, height / box.height);
  return {
    scale,
    shiftX: (width - box.width * scale) / 2 - box.x * scale,
    shiftY: (height - box.height * scale) / 2 - box.y * scale,
    box,
    width,
    height,
  };
}

/**
 * Puts drawing commands around a page's own. The page's commands can't change what comes
 * after, because `before` starts with `q` and `after` with `Q`.
 */
export function wrapContent(page: PDFDict, before: string, after: string) {
  const { context } = page;
  const key = PDFName.of('Contents');
  const contents = page.get(key);
  // Always a new list, because pages can share one.
  const streams = asArray(context, contents)?.asArray() ?? (contents ? [contents] : []);
  const list = PDFArray.withContext(context);
  list.push(context.register(context.stream(before)));
  for (const stream of streams) list.push(stream);
  list.push(context.register(context.stream(after)));
  page.set(key, list);
}

/** Applies a placement to a copied page: its content, its boxes and its annotations. */
export function resizePage(page: PDFDict, placement: Placement, moved: Set<PDFDict>) {
  const { context } = page;
  const { scale, shiftX, shiftY, box, width, height } = placement;
  const numbers = (...values: number[]) => values.map((value) => +value.toFixed(5)).join(' ');
  wrapContent(
    page,
    `q ${numbers(scale, 0, 0, scale, shiftX, shiftY)} cm ` +
      `${numbers(box.x, box.y, box.width, box.height)} re W n\n`,
    '\nQ\n',
  );

  page.set(PDFName.of('MediaBox'), context.obj([0, 0, width, height]));
  for (const key of ['CropBox', 'BleedBox', 'TrimBox', 'ArtBox', 'UserUnit']) {
    page.delete(PDFName.of(key));
  }

  for (const item of childItems(page, 'Annots')) {
    const annotation = context.lookup(item);
    // Two pages can share an annotation. Move it once.
    if (!(annotation instanceof PDFDict) || moved.has(annotation)) continue;
    moved.add(annotation);
    for (const key of ['Rect', 'QuadPoints', 'Vertices', 'L', 'CL']) {
      movePoints(annotation, PDFName.of(key), placement);
    }
    const strokes = childItems(annotation, 'InkList').map((stroke) =>
      movedPoints(context, asArray(context, stroke), placement),
    );
    if (strokes.length > 0) annotation.set(PDFName.of('InkList'), context.obj(strokes));
  }
}

function movePoints(dict: PDFDict, key: PDFName, placement: Placement) {
  const points = asArray(dict.context, dict.get(key));
  if (points) dict.set(key, movedPoints(dict.context, points, placement));
}

function movedPoints(context: PDFContext, points: PDFArray | undefined, placement: Placement) {
  const result = PDFArray.withContext(context);
  points?.asArray().forEach((item, index) => {
    const place = index % 2 === 0 ? placeX : placeY;
    result.push(PDFNumber.of(place(placement, asNumber(context, item) ?? 0)));
  });
  return result;
}
