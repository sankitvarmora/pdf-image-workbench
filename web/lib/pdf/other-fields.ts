import { PDFDict, PDFRef, type PDFObject } from 'pdf-lib';
import { childDict, childItems } from './pdf-objects';
import type { SourcePage, SourcePdf } from './source-pdf';

/**
 * The form fields that show only on pages that aren't in `kept`. A file with a few pages must
 * not carry what someone typed on the others, where nobody would see it.
 */
export function fieldsOnOtherPages(source: SourcePdf, kept: readonly SourcePage[]): PDFRef[] {
  const { context, catalog } = source;
  const shown = new Set<PDFObject>();
  for (const { entries } of kept) {
    const page = PDFDict.fromMapWithContext(new Map(entries), context);
    for (const annotation of childItems(page, 'Annots')) shown.add(annotation);
  }

  const dropped: PDFRef[] = [];
  const seen = new Set<PDFObject>();
  /** True when the field, or one inside it, is on a page we keep. */
  function visit(field: PDFObject): boolean {
    if (seen.has(field)) return true;
    seen.add(field);
    const dict = context.lookup(field);
    const kids = dict instanceof PDFDict ? childItems(dict, 'Kids') : [];
    // Every one must be visited, so not `some`.
    const isShown = kids.map(visit).includes(true) || shown.has(field);
    if (!isShown && field instanceof PDFRef) dropped.push(field);
    return isShown;
  }
  childItems(childDict(catalog, 'AcroForm'), 'Fields').forEach(visit);
  return dropped;
}
