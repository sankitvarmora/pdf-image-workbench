import {
  PDFArray,
  PDFDict,
  PDFInvalidObject,
  PDFName,
  PDFNull,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib';
import { isActive } from '@/lib/pdf/active-content';
import { asArray, asNumber, isName, textKey, type MaybeObject } from '@/lib/pdf/pdf-objects';
import { visibleBox, type SourcePage, type SourcePdf } from '@/lib/pdf/source-pdf';
import { fieldsOnOtherPages } from './other-fields';
import { placeOnA4, placeX, placeY, type Placement } from './page-size';

// Parts of a file that mean nothing in another one. A page that isn't in the page tree was
// deleted, so a leftover link must not bring it back.
const leftBehind = ['Page', 'Pages', 'Catalog', 'StructTreeRoot', 'StructElem'];
// `AA` holds what a page does when it opens, such as running a script.
const skippedPageKeys = ['Parent', 'StructParents', 'B', 'AA'].map((key) => PDFName.of(key));

export interface CopiedPage {
  ref: PDFRef;
  dict: PDFDict;
  placement?: Placement;
}

/**
 * Copies pages, and everything they use, from one PDF into another. pdf-lib's `copyPages`
 * makes a second copy of a page for every link to it, so links and bookmarks would point at
 * pages that aren't in the file. This gives each page its new reference first.
 */
export class PageCopier {
  /** Set when some pages of the file stay out, so what belongs to them must too. */
  private readonly isPart: boolean;
  readonly pages: CopiedPage[] = [];
  private readonly copied = new Map<PDFRef, PDFObject>();
  private readonly waiting: { from: PDFObject; to: PDFRef }[] = [];

  constructor(
    readonly source: SourcePdf,
    readonly target: PDFContext,
    {
      makeA4 = false,
      pages = source.pages,
    }: { makeA4?: boolean; pages?: readonly SourcePage[] } = {},
  ) {
    this.isPart = source.pages.some((page) => !pages.includes(page));
    if (this.isPart) {
      for (const ref of fieldsOnOtherPages(source, pages)) this.copied.set(ref, PDFNull);
    }
    for (const { ref, entries } of pages) {
      const box = makeA4 ? visibleBox(source.context, (key) => entries.get(key)) : undefined;
      const page = {
        ref: target.nextRef(),
        dict: PDFDict.withContext(target),
        placement: box && placeOnA4(box),
      };
      this.pages.push(page);
      // A file can list one page twice. Links then go to the first.
      if (!this.copied.has(ref)) this.copied.set(ref, page.ref);
    }
    pages.forEach((page, index) => this.copyPage(page, this.pages[index]));
    this.finish();
  }

  private copyPage({ entries }: SourcePage, { ref, dict }: CopiedPage) {
    for (const [key, value] of entries) {
      if (!skippedPageKeys.includes(key)) dict.set(key, this.copy(value));
    }
    this.target.assign(ref, dict);
  }

  /** Copies everything that `copy` left for later. Call it after the last `copy`. */
  finish() {
    // A list, not recursion: pages that link to each other can form very long chains.
    for (let next = this.waiting.pop(); next; next = this.waiting.pop()) {
      this.target.assign(next.to, this.copy(next.from));
    }
  }

  copy(object: PDFObject): PDFObject {
    if (object instanceof PDFRef) return this.copyRef(object);
    if (object instanceof PDFDict) return this.copyDict(object);
    if (object instanceof PDFArray) {
      const list = PDFArray.withContext(this.target);
      for (const item of object.asArray()) list.push(this.copy(item));
      return list;
    }
    if (object instanceof PDFRawStream) {
      return PDFRawStream.of(this.copyDict(object.dict), object.contents);
    }
    if (object instanceof PDFInvalidObject) return PDFNull;
    // Names, numbers and strings never change, so both files can share them.
    return object;
  }

  private copyRef(ref: PDFRef): PDFObject {
    const known = this.copied.get(ref);
    if (known) return known;
    const from = this.source.context.lookup(ref);
    const dropped =
      !from || (from instanceof PDFDict && leftBehind.some((type) => isName(from, 'Type', type)));
    const to = dropped ? PDFNull : this.target.nextRef();
    this.copied.set(ref, to);
    if (from && to instanceof PDFRef) this.waiting.push({ from, to });
    return to;
  }

  private copyDict(dict: PDFDict): PDFDict {
    const result = PDFDict.withContext(this.target);
    const isGoTo = isName(dict, 'S', 'GoTo');
    const isSignature = isName(dict, 'FT', 'Sig');
    for (const [key, value] of dict.entries()) {
      if (key === PDFName.of('Dest') || (isGoTo && key === PDFName.of('D'))) {
        const destination = this.copyDestination(value);
        if (destination) result.set(key, destination);
      } else if (isGoTo && key === PDFName.of('SD')) {
        // Points into the structure tree, which isn't copied.
      } else if (isSignature && key === PDFName.of('V')) {
        // A signature is only valid for the file it was made in. Its picture stays.
      } else if (isActive(dict, key, value)) {
        // Scripts and programs. See lib/pdf/active-content.ts.
      } else if (this.isPart && key === PDFName.of('Kids')) {
        result.set(key, this.copyKids(value));
      } else {
        result.set(key, this.copy(value));
      }
    }
    return result;
  }

  /** Leaves out the form fields of pages that stay behind. */
  private copyKids(value: PDFObject): PDFObject {
    const kids = asArray(this.source.context, value);
    if (!kids) return this.copy(value);
    const list = PDFArray.withContext(this.target);
    for (const kid of kids.asArray()) {
      const copy = this.copy(kid);
      if (copy !== PDFNull) list.push(copy);
    }
    return list;
  }

  /** Where a link or bookmark goes. Undefined when that page doesn't exist. */
  copyDestination(value: PDFObject): PDFArray | undefined {
    const { context, destinations, pages } = this.source;
    let found: MaybeObject = context.lookup(value);
    const name = textKey(found);
    if (name !== undefined) found = context.lookup(destinations.get(name));
    if (found instanceof PDFDict) found = context.lookup(found.get(PDFName.of('D')));
    if (!(found instanceof PDFArray) || found.size() === 0) return undefined;

    // Some files give the page's number instead of the page.
    const [first, fit, ...values] = found.asArray();
    const sourceRef = first instanceof PDFNumber ? pages[first.asNumber()]?.ref : first;
    const ref = sourceRef instanceof PDFRef ? this.copied.get(sourceRef) : undefined;
    const page = this.pages.find((item) => item.ref === ref);
    if (!page) return undefined;

    const result = PDFArray.withContext(this.target);
    result.push(page.ref);
    if (fit) result.push(this.copy(fit));
    const axes = destinationAxes(fit);
    values.forEach((item, index) => {
      const number = asNumber(context, item);
      const place = page.placement && axes[index];
      result.push(
        place && page.placement && number !== undefined
          ? PDFNumber.of(place(page.placement, number))
          : this.copy(item),
      );
    });
    return result;
  }
}

/** Which of a destination's values are positions on the page. */
function destinationAxes(fit: MaybeObject): (typeof placeX | undefined)[] {
  switch (fit) {
    case PDFName.of('XYZ'):
      return [placeX, placeY];
    case PDFName.of('FitH'):
    case PDFName.of('FitBH'):
      return [placeY];
    case PDFName.of('FitV'):
    case PDFName.of('FitBV'):
      return [placeX];
    case PDFName.of('FitR'):
      return [placeX, placeY, placeX, placeY];
    default:
      return [];
  }
}
