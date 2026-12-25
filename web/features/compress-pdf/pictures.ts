import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  type PDFContext,
} from 'pdf-lib';
import { asArray, asNumber, isName } from '@/lib/pdf/pdf-objects';
import { maxPixels } from '@/src/config/limits';
import { readJpeg } from '@/lib/pdf/jpeg';
import type { Size } from './picture-sizes';

/** How much detail the pictures keep. */
export interface Level {
  /** Dots per inch at the size the picture is shown. */
  dpi: number;
  /** JPEG quality, from 0 to 1. */
  quality: number;
}

interface Pixels {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

/** Makes a JPEG from a JPEG or from pixels. Undefined when it can't. */
export type EncodeJpeg = (
  source: Uint8Array<ArrayBuffer> | Pixels,
  target: { width: number; height: number; quality: number },
) => Promise<Uint8Array<ArrayBuffer> | undefined>;

export interface Picture {
  ref: PDFRef;
  stream: PDFRawStream;
  width: number;
  height: number;
  /** Colors per pixel: 1 or 3. */
  components: 1 | 3;
  isJpeg: boolean;
}

/** Not worth the loss of quality below this. */
const smallestBytes = 2048;
/** A new picture must be at least this much smaller, or the old one stays. */
const worthwhile = 0.95;

const key = (name: string) => PDFName.of(name);

/**
 * The pictures that can become a smaller JPEG. The rest stay as they are: masks, print colors,
 * black and white scans (already small), and anything unusual, because a wrong guess would
 * spoil the page.
 */
export function findPictures(context: PDFContext): Picture[] {
  const streams = context
    .enumerateIndirectObjects()
    .filter((entry): entry is [PDFRef, PDFRawStream] => entry[1] instanceof PDFRawStream);
  const masks = new Set(
    streams.flatMap(([, { dict }]) => [dict.get(key('SMask')), dict.get(key('Mask'))]),
  );
  return streams.flatMap(([ref, stream]) => {
    const picture = masks.has(ref) ? undefined : readPicture(ref, stream);
    return picture ? [picture] : [];
  });
}

function readPicture(ref: PDFRef, stream: PDFRawStream): Picture | undefined {
  const { dict } = stream;
  const { context } = dict;
  if (!isName(dict, 'Subtype', 'Image') || stream.contents.length < smallestBytes) return undefined;

  const width = asNumber(context, dict.get(key('Width'))) ?? 0;
  const height = asNumber(context, dict.get(key('Height'))) ?? 0;
  const components = colorsPerPixel(dict);
  const filter = onlyFilter(dict);
  const parameters = filterParameters(dict);
  const isPlain =
    width >= 1 &&
    height >= 1 &&
    width * height <= maxPixels &&
    asNumber(context, dict.get(key('BitsPerComponent'))) === 8 &&
    !dict.has(key('Decode')) &&
    // A list here makes one color see-through, and JPEG changes colors slightly.
    !asArray(context, dict.get(key('Mask'))) &&
    !(softMask(dict)?.has(key('Matte')) ?? false);
  if (!isPlain || !components) return undefined;

  if (filter === key('DCTDecode')) {
    if (parameters?.has(key('ColorTransform'))) return undefined;
    const jpeg = readJpeg(bytesOf(stream));
    // The dictionary can be wrong. What counts is the JPEG.
    const matches =
      jpeg?.width === width && jpeg.height === height && jpeg.components === components;
    return matches ? { ref, stream, width, height, components, isJpeg: true } : undefined;
  }
  if (filter === key('FlateDecode')) {
    const predictor = asNumber(context, parameters?.get(key('Predictor'))) ?? 1;
    const matches =
      predictor === 1 ||
      (predictor >= 10 &&
        asNumber(context, parameters?.get(key('Columns'))) === width &&
        (asNumber(context, parameters?.get(key('Colors'))) ?? 1) === components &&
        (asNumber(context, parameters?.get(key('BitsPerComponent'))) ?? 8) === 8);
    return matches ? { ref, stream, width, height, components, isJpeg: false } : undefined;
  }
  return undefined;
}

function softMask(dict: PDFDict): PDFDict | undefined {
  const mask = dict.context.lookup(dict.get(key('SMask')));
  return mask instanceof PDFRawStream ? mask.dict : undefined;
}

function onlyFilter(dict: PDFDict) {
  const filter = dict.context.lookup(dict.get(key('Filter')));
  if (!(filter instanceof PDFArray)) return filter;
  return filter.size() === 1 ? dict.context.lookup(filter.get(0)) : undefined;
}

function filterParameters(dict: PDFDict): PDFDict | undefined {
  const value = dict.context.lookup(dict.get(key('DecodeParms')));
  const first = value instanceof PDFArray ? dict.context.lookup(value.asArray()[0]) : value;
  return first instanceof PDFDict ? first : undefined;
}

function colorsPerPixel(dict: PDFDict): 1 | 3 | undefined {
  const { context } = dict;
  const space = context.lookup(dict.get(key('ColorSpace')));
  const kind = space instanceof PDFArray ? context.lookup(space.asArray()[0]) : space;
  if (kind === key('DeviceRGB') || kind === key('CalRGB')) return 3;
  if (kind === key('DeviceGray') || kind === key('CalGray')) return 1;
  if (kind !== key('ICCBased') || !(space instanceof PDFArray)) return undefined;
  const profile = context.lookup(space.asArray()[1]);
  const count = profile instanceof PDFRawStream && asNumber(context, profile.dict.get(key('N')));
  return count === 1 || count === 3 ? count : undefined;
}

/** The new contents, or undefined when the picture is best left alone. */
export async function shrinkPicture(
  picture: Picture,
  shown: Size,
  { dpi, quality }: Level,
  encode: EncodeJpeg,
): Promise<NewPicture | undefined> {
  const { width, height, stream } = picture;
  const wanted = Math.max((shown.width * dpi) / 72 / width, (shown.height * dpi) / 72 / height);
  // Making a picture only a little smaller blurs it for nothing.
  const scale = wanted < 0.9 ? wanted : 1;
  const target = {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    quality,
  };
  const source = picture.isJpeg ? readJpeg(bytesOf(stream))?.plain : readPixels(picture);
  const jpeg = source && (await encode(source, target));
  return jpeg && jpeg.length < stream.contents.length * worthwhile
    ? { ...target, jpeg }
    : undefined;
}

export interface NewPicture {
  width: number;
  height: number;
  jpeg: Uint8Array;
}

export function replacePicture({ ref, stream, components }: Picture, next: NewPicture) {
  const { context } = stream.dict;
  const dict = stream.dict.clone(context);
  dict.set(key('Width'), PDFNumber.of(next.width));
  dict.set(key('Height'), PDFNumber.of(next.height));
  dict.set(key('Filter'), key('DCTDecode'));
  dict.delete(key('DecodeParms'));
  dict.delete(key('Alternates'));
  // Browsers write gray pictures as color too.
  if (components === 1) dict.set(key('ColorSpace'), key('DeviceRGB'));
  context.assign(ref, PDFRawStream.of(dict, next.jpeg));
}

function bytesOf(stream: PDFRawStream) {
  return stream.contents as Uint8Array<ArrayBuffer>;
}

function readPixels({ stream, width, height, components }: Picture): Pixels | undefined {
  const { context } = stream.dict;
  const predictor = asNumber(context, filterParameters(stream.dict)?.get(key('Predictor'))) ?? 1;
  let colors: Uint8Array;
  try {
    colors = decodePDFRawStream(stream).decode();
    if (predictor >= 10) colors = undoPngFilter(colors, width * components, components);
  } catch (error) {
    if (error instanceof RangeError) throw error;
    return undefined;
  }
  if (colors.length < width * height * components) return undefined;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let from = 0, to = 0; to < pixels.length; from += components, to += 4) {
    pixels[to] = colors[from];
    pixels[to + 1] = colors[components === 3 ? from + 1 : from];
    pixels[to + 2] = colors[components === 3 ? from + 2 : from];
    pixels[to + 3] = 255;
  }
  return { pixels, width, height };
}

/** Each row starts with the filter that PNG used for it. pdf-lib doesn't undo them. */
export function undoPngFilter(bytes: Uint8Array, rowLength: number, pixelLength: number) {
  const rows = Math.floor(bytes.length / (rowLength + 1));
  const result = new Uint8Array(rows * rowLength);
  for (let row = 0; row < rows; row++) {
    const from = row * (rowLength + 1) + 1;
    const to = row * rowLength;
    const filter = bytes[from - 1];
    for (let column = 0; column < rowLength; column++) {
      const left = column >= pixelLength ? result[to + column - pixelLength] : 0;
      const up = row > 0 ? result[to + column - rowLength] : 0;
      const corner =
        row > 0 && column >= pixelLength ? result[to + column - rowLength - pixelLength] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) guess = paeth(left, up, corner);
      result[to + column] = bytes[from + column] + guess;
    }
  }
  return result;
}

function paeth(left: number, up: number, corner: number): number {
  const estimate = left + up - corner;
  const toLeft = Math.abs(estimate - left);
  const toUp = Math.abs(estimate - up);
  const toCorner = Math.abs(estimate - corner);
  if (toLeft <= toUp && toLeft <= toCorner) return left;
  return toUp <= toCorner ? up : corner;
}
