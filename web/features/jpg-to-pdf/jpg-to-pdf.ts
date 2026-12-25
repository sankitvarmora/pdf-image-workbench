import { PDFDocument, PDFName, PDFNumber, PDFRawStream, type PDFContext } from 'pdf-lib';
import { readOrientation } from '@/lib/image/orientation';
import { readJpeg } from '@/lib/pdf/jpeg';
import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { readBytes } from '@/lib/pdf/read-bytes';
import { siteName } from '@/lib/site';
import type { ToolJob } from '@/lib/tool-job';

export interface PageSettings {
  /** `picture` makes each page as large as its picture. */
  pageSize: 'a4' | 'picture';
  border: boolean;
}

/** A picture in a form that a PDF can hold. */
export interface PdfPicture {
  width: number;
  height: number;
  bytes: Uint8Array<ArrayBuffer>;
  /** JPG data, or rows of colors packed with Deflate, each after a PNG filter. */
  kind: 'jpeg' | 'rows';
  /** 1 for gray, 3 for color. */
  components: 1 | 3;
}

const a4 = { short: 595.28, long: 841.89 };
/** 36 points are half an inch. */
const borderWidth = 36;
/** A pixel on a screen is 1/96 inch, and a point is 1/72. */
const pointsPerPixel = 72 / 96;
/** Readers refuse longer sides. */
const longestSide = 14_000;

/** Puts each picture on a page of its own. `redraw` handles what a PDF can't hold as it is. */
export async function makePdf(
  files: readonly File[],
  settings: PageSettings,
  redraw: (file: File) => Promise<PdfPicture>,
  onProgress: ToolJob['onProgress'],
): Promise<Blob> {
  const output = await PDFDocument.create({ updateMetadata: false });
  output.setProducer(siteName);
  output.setCreationDate(new Date());
  const { context, catalog } = output;
  const writer = new PdfWriter(context);
  const pageTree = catalog.Pages();
  const parent = catalog.get(PDFName.of('Pages'));

  onProgress({ step: 0, percent: 0 });
  for (const [index, file] of files.entries()) {
    const picture = (await asItIs(file)) ?? (await redraw(file));
    const { page, box } = placePicture(picture, settings);
    const content = `q ${[box.width, 0, 0, box.height, box.x, box.y].map(round).join(' ')} cm /Picture Do Q`;
    const dict = context.obj({
      Type: 'Page',
      MediaBox: [0, 0, round(page.width), round(page.height)],
      Resources: { XObject: { Picture: context.register(toStream(context, picture)) } },
      Contents: context.register(context.stream(content)),
    });
    if (parent) dict.set(PDFName.of('Parent'), parent);
    pageTree.Kids().push(context.register(dict));
    // Lets go of each picture before the next one.
    writer.flushStreams();
    onProgress({ percent: ((index + 1) / files.length) * 100 });
  }
  pageTree.set(PDFName.of('Count'), PDFNumber.of(files.length));
  return writer.finish();
}

/** Most JPGs go in unchanged, so they lose nothing. Without their camera data and location. */
async function asItIs(file: File): Promise<PdfPicture | undefined> {
  const bytes = new Uint8Array(await readBytes(file));
  const jpeg = readJpeg(bytes);
  if (!jpeg || readOrientation(bytes) !== 1) return undefined;
  const { width, height, components, plain } = jpeg;
  // Print colors are stored in several ways. The browser knows them all.
  if (components !== 1 && components !== 3) return undefined;
  return { width, height, components, bytes: plain, kind: 'jpeg' };
}

export function placePicture(
  { width, height }: { width: number; height: number },
  { pageSize, border }: PageSettings,
) {
  const gap = border ? borderWidth : 0;
  if (pageSize === 'picture') {
    const scale = Math.min(pointsPerPixel, (longestSide - 2 * gap) / Math.max(width, height));
    const box = { x: gap, y: gap, width: width * scale, height: height * scale };
    return { page: { width: box.width + 2 * gap, height: box.height + 2 * gap }, box };
  }
  const isWide = width > height;
  const page = {
    width: isWide ? a4.long : a4.short,
    height: isWide ? a4.short : a4.long,
  };
  const scale = Math.min((page.width - 2 * gap) / width, (page.height - 2 * gap) / height);
  const box = { width: width * scale, height: height * scale };
  return {
    page,
    box: { ...box, x: (page.width - box.width) / 2, y: (page.height - box.height) / 2 },
  };
}

function toStream(
  context: PDFContext,
  { width, height, bytes, kind, components }: PdfPicture,
): PDFRawStream {
  const dict = context.obj({
    Type: 'XObject',
    Subtype: 'Image',
    Width: width,
    Height: height,
    BitsPerComponent: 8,
    ColorSpace: components === 1 ? 'DeviceGray' : 'DeviceRGB',
    Filter: kind === 'jpeg' ? 'DCTDecode' : 'FlateDecode',
    Length: bytes.length,
  });
  if (kind === 'rows') {
    const parameters = { Predictor: 15, Colors: components, BitsPerComponent: 8, Columns: width };
    dict.set(PDFName.of('DecodeParms'), context.obj(parameters));
  }
  return PDFRawStream.of(dict, bytes);
}

const round = (value: number) => +value.toFixed(3);
