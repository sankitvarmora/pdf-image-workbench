import {
  ParseSpeeds,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRef,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib';
import { asArray, asNumber, childDict, childItems, textKey, type MaybeObject } from './pdf-objects';

const inheritable = ['Resources', 'MediaBox', 'CropBox', 'Rotate'].map((key) => PDFName.of(key));

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SourcePage {
  ref: PDFRef;
  /** The page's entries, with those it gets from the page tree filled in. */
  entries: Map<PDFName, PDFObject>;
}

/** An input file, opened for copying. */
export interface SourcePdf {
  context: PDFContext;
  catalog: PDFDict;
  pages: SourcePage[];
  /** Destinations that links and bookmarks point to by name. */
  destinations: Map<string, PDFObject>;
}

/** pdf-lib copies every picture and font out of the file. This shares the memory instead. */
class SharedBytes extends Uint8Array<ArrayBuffer> {
  override slice(start?: number, end?: number) {
    return this.subarray(start, end);
  }
}

/** Throws if the file is damaged or encrypted. */
export async function openPdf(bytes: ArrayBuffer): Promise<SourcePdf> {
  const { context, catalog } = await PDFDocument.load(new SharedBytes(bytes), {
    updateMetadata: false,
    parseSpeed: ParseSpeeds.Fastest,
  });
  return {
    context,
    catalog,
    pages: findPages(context, catalog),
    destinations: findDestinations(context, catalog),
  };
}

/**
 * Walks the page tree. Done here because pdf-lib skips pages it doesn't recognise, and a
 * page must never go missing without an error.
 */
function findPages(context: PDFContext, catalog: PDFDict): SourcePage[] {
  type Entries = SourcePage['entries'];
  const pages: SourcePage[] = [];
  const open = new Set<PDFRef>();

  function visit(node: PDFObject, inherited: Entries): void {
    const dict = context.lookup(node);
    if (!(node instanceof PDFRef) || !(dict instanceof PDFDict) || open.has(node)) {
      throw new Error('Broken page tree');
    }
    const kids = asArray(context, dict.get(PDFName.of('Kids')));
    if (!kids) {
      pages.push({ ref: node, entries: new Map([...inherited, ...dict.entries()]) });
      return;
    }
    const passedOn = new Map(inherited);
    for (const key of inheritable) {
      const value = dict.get(key);
      if (value) passedOn.set(key, value);
    }
    open.add(node);
    for (const kid of kids.asArray()) visit(kid, passedOn);
    open.delete(node);
  }

  const root = catalog.get(PDFName.of('Pages'));
  if (root) visit(root, new Map());
  if (pages.length === 0) throw new Error('No pages');
  return pages;
}

/** Old files list named destinations in a dictionary, newer ones in a tree. */
function findDestinations(context: PDFContext, catalog: PDFDict): Map<string, PDFObject> {
  const found = new Map<string, PDFObject>();
  const add = (key: MaybeObject, value: PDFObject) => {
    const name = textKey(context.lookup(key));
    if (name !== undefined) found.set(name, value);
  };

  for (const [key, value] of childDict(catalog, 'Dests')?.entries() ?? []) add(key, value);

  const seen = new Set<PDFDict>();
  const nodes = [childDict(childDict(catalog, 'Names'), 'Dests')];
  for (let node = nodes.pop(); node; node = nodes.pop()) {
    if (seen.has(node)) continue;
    seen.add(node);
    const names = childItems(node, 'Names');
    for (let index = 0; index + 1 < names.length; index += 2) add(names[index], names[index + 1]);
    for (const kid of childItems(node, 'Kids')) {
      const child = context.lookup(kid);
      if (child instanceof PDFDict) nodes.push(child);
    }
  }
  return found;
}

/** The part of the page that people see, before any rotation. */
export function visibleBox(context: PDFContext, get: (key: PDFName) => MaybeObject): Box {
  const letter = { x: 0, y: 0, width: 612, height: 792 };
  const media = toBox(context, get(PDFName.of('MediaBox'))) ?? letter;
  const crop = toBox(context, get(PDFName.of('CropBox')));
  if (!crop) return media;
  const x = Math.max(media.x, crop.x);
  const y = Math.max(media.y, crop.y);
  const width = Math.min(media.x + media.width, crop.x + crop.width) - x;
  const height = Math.min(media.y + media.height, crop.y + crop.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : media;
}

function toBox(context: PDFContext, object: MaybeObject): Box | undefined {
  const corners = asArray(context, object)
    ?.asArray()
    .map((item) => asNumber(context, item) ?? NaN);
  if (corners?.length !== 4 || !corners.every(Number.isFinite)) return undefined;
  const [x1, y1, x2, y2] = corners;
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return width > 0 && height > 0
    ? { x: Math.min(x1, x2), y: Math.min(y1, y2), width, height }
    : undefined;
}
