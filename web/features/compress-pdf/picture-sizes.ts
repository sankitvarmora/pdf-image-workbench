import {
  decodePDFRawStream,
  PDFDict,
  PDFName,
  PDFRawStream,
  PDFRef,
  type PDFObject,
} from 'pdf-lib';
import { asArray, asNumber, childDict, isName, type MaybeObject } from '@/lib/pdf/pdf-objects';
import { visibleBox, type SourcePdf } from '@/lib/pdf/source-pdf';

/** In points, 72 to an inch. */
export interface Size {
  width: number;
  height: number;
}

/** Moves and scales a drawing: [a, b, c, d]. Where it is doesn't matter here. */
type Scale = [number, number, number, number];

/** More than any real file has. A file made to waste time stops here. */
const maxDrawings = 100_000;
const maxDepth = 12;

/**
 * Finds the largest size each picture is shown at, by following the drawing commands of every
 * page. A picture it can't find may fill a page, so `sizeOf` then gives the largest page.
 */
export function findPictureSizes({ context, pages }: SourcePdf): (ref: PDFRef) => Size {
  const found = new Map<PDFRef, Size>();
  const largest = { width: 0, height: 0 };
  let drawings = 0;
  let complete = true;

  function draw(content: Uint8Array, resources: PDFDict | undefined, start: Scale, depth: number) {
    const objects = childDict(resources, 'XObject');
    const saved: Scale[] = [];
    let scale = start;
    for (const { operator, numbers, name } of readCommands(content)) {
      if (operator === 'q') saved.push(scale);
      else if (operator === 'Q') scale = saved.pop() ?? scale;
      else if (operator === 'cm' && numbers.length >= 6) scale = multiply(numbers.slice(-6), scale);
      else if (operator === 'Do' && name !== undefined) {
        const ref = objects?.get(PDFName.of(name));
        const object = context.lookup(ref);
        if (!(ref instanceof PDFRef) || !(object instanceof PDFRawStream)) continue;
        drawings += 1;
        if (drawings > maxDrawings || depth > maxDepth) throw new Error('Too many drawings');
        if (isName(object.dict, 'Subtype', 'Image')) {
          const before = found.get(ref);
          found.set(ref, {
            width: Math.max(before?.width ?? 0, Math.hypot(scale[0], scale[1])),
            height: Math.max(before?.height ?? 0, Math.hypot(scale[2], scale[3])),
          });
        } else {
          const matrix = numbersOf(object.dict.get(PDFName.of('Matrix')));
          const inner = matrix.length === 6 ? multiply(matrix, scale) : scale;
          // Old files leave out a form's resources and use those of the page.
          const own = childDict(object.dict, 'Resources') ?? resources;
          draw(decodePDFRawStream(object).decode(), own, inner, depth + 1);
        }
      }
    }
  }

  function numbersOf(object: MaybeObject): number[] {
    return (asArray(context, object)?.asArray() ?? []).map((item) => asNumber(context, item) ?? 0);
  }

  for (const { entries } of pages) {
    const unit = asNumber(context, entries.get(PDFName.of('UserUnit'))) ?? 1;
    const box = visibleBox(context, (key) => entries.get(key));
    largest.width = Math.max(largest.width, box.width * unit);
    largest.height = Math.max(largest.height, box.height * unit);
    try {
      const resources = context.lookup(entries.get(PDFName.of('Resources')));
      draw(
        readContent(entries.get(PDFName.of('Contents'))),
        resources instanceof PDFDict ? resources : undefined,
        [unit, 0, 0, unit],
        0,
      );
    } catch {
      complete = false;
    }
  }

  /** A page's content can be in pieces, which count as one text. */
  function readContent(contents: MaybeObject): Uint8Array {
    const list: PDFObject[] = asArray(context, contents)?.asArray() ?? (contents ? [contents] : []);
    const pieces = list.flatMap((item) => {
      const stream = context.lookup(item);
      return stream instanceof PDFRawStream ? [decodePDFRawStream(stream).decode()] : [];
    });
    const content = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length + 1, 0));
    let offset = 0;
    for (const piece of pieces) {
      content.set(piece, offset);
      offset += piece.length;
      content[offset++] = 0x20;
    }
    return content;
  }

  return (ref) => (complete && found.get(ref)) || largest;
}

function multiply([a, b, c, d]: number[], [e, f, g, h]: Scale): Scale {
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
}

interface Command {
  operator: string;
  numbers: number[];
  name?: string;
}

const isSpace = (byte: number) => byte <= 0x20;
const isDelimiter = (byte: number) => '()<>[]{}/%'.includes(String.fromCharCode(byte));

/** Splits drawing commands. Text and lists are skipped, because no picture needs them. */
export function* readCommands(bytes: Uint8Array): Generator<Command> {
  let numbers: number[] = [];
  let name: string | undefined;
  let at = 0;

  const word = () => {
    const start = at;
    while (at < bytes.length && !isSpace(bytes[at]) && !isDelimiter(bytes[at])) at++;
    return String.fromCharCode(...bytes.subarray(start, Math.min(at, start + 200)));
  };

  while (at < bytes.length) {
    const byte = bytes[at];
    if (isSpace(byte)) {
      at++;
    } else if (byte === 0x25 /* % */) {
      while (at < bytes.length && bytes[at] !== 0x0a && bytes[at] !== 0x0d) at++;
    } else if (byte === 0x28 /* ( */) {
      at = endOfString(bytes, at);
    } else if (byte === 0x3c /* < */ && bytes[at + 1] !== 0x3c) {
      while (at < bytes.length && bytes[at] !== 0x3e) at++;
      at++;
    } else if (byte === 0x2f /* / */) {
      at++;
      name = word();
    } else if (isDelimiter(byte)) {
      at++;
    } else {
      const text = word();
      const number = Number(text);
      if (!Number.isNaN(number)) {
        numbers.push(number);
        continue;
      }
      if (text === 'ID') at = endOfInlineImage(bytes, at);
      else yield { operator: text, numbers, name };
      numbers = [];
      name = undefined;
    }
  }
}

function endOfString(bytes: Uint8Array, start: number): number {
  let depth = 0;
  for (let at = start; at < bytes.length; at++) {
    if (bytes[at] === 0x5c /* \ */) at++;
    else if (bytes[at] === 0x28) depth++;
    else if (bytes[at] === 0x29 && --depth === 0) return at + 1;
  }
  return bytes.length;
}

/** The picture's bytes can be anything, so look for "EI" with space around it. */
function endOfInlineImage(bytes: Uint8Array, start: number): number {
  for (let at = start; at + 2 < bytes.length; at++) {
    if (
      isSpace(bytes[at]) &&
      bytes[at + 1] === 0x45 &&
      bytes[at + 2] === 0x49 &&
      (at + 3 >= bytes.length || isSpace(bytes[at + 3]))
    ) {
      return at + 3;
    }
  }
  return bytes.length;
}
