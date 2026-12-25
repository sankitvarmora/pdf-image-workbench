import { PDFDocument, PDFName, PDFNumber, type PDFContext } from 'pdf-lib';
import { siteName } from '@/lib/site';
import { copyBookmarks, writeBookmarks } from './bookmarks';
import { FormMerger } from './forms';
import { LayerMerger } from './layers';
import { PageCopier } from './page-copier';
import { asNumber, childDict, isName } from './pdf-objects';
import { PdfWriter } from './pdf-writer';
import { visibleBox, type SourcePdf } from './source-pdf';

export interface PageChoice {
  /** Counted from 0. */
  index: number;
  /** Degrees to turn it to the right, on top of how it is now. */
  turn?: number;
  /** An empty page of the same size in its place. */
  isBlank?: boolean;
}

/** Makes a new PDF from some pages of another, in the order given. */
export async function copyPages(source: SourcePdf, choices: readonly PageChoice[]): Promise<Blob> {
  const output = await PDFDocument.create({ updateMetadata: false });
  output.setProducer(siteName);
  output.setCreationDate(new Date());
  const { context, catalog } = output;

  const copier = new PageCopier(source, context, {
    pages: choices.flatMap(({ index, isBlank }) => (isBlank ? [] : [source.pages[index]])),
  });
  // A bookmark to a page that stays behind would lead nowhere.
  const bookmarks = copyBookmarks(copier).flatMap(function keep(item): (typeof item)[] {
    const children = item.children.flatMap(keep);
    const action = childDict(item.dict, 'A');
    const hasTarget =
      item.dict.has(PDFName.of('Dest')) ||
      (action && (!isName(action, 'S', 'GoTo') || action.has(PDFName.of('D'))));
    return hasTarget || children.length > 0 ? [{ ...item, children }] : [];
  });
  const forms = new FormMerger(context);
  const layers = new LayerMerger(context);
  forms.add(copier);
  layers.add(copier);
  copier.finish();

  const pageTree = catalog.Pages();
  const pageTreeRef = catalog.get(PDFName.of('Pages'));
  const copies = copier.pages.values();
  for (const { index, turn = 0, isBlank } of choices) {
    const page = isBlank ? blankPage(source, index, context) : copies.next().value;
    if (!page) throw new Error('No page');
    const { ref, dict } = page;
    if (turn !== 0) {
      const now = asNumber(context, dict.get(PDFName.of('Rotate'))) ?? 0;
      dict.set(PDFName.of('Rotate'), PDFNumber.of((((now + turn) % 360) + 360) % 360));
    }
    if (pageTreeRef) dict.set(PDFName.of('Parent'), pageTreeRef);
    pageTree.Kids().push(ref);
  }
  pageTree.set(PDFName.of('Count'), PDFNumber.of(choices.length));
  writeBookmarks(context, catalog, bookmarks);
  forms.write(catalog);
  layers.write(catalog);
  return new PdfWriter(context).finish();
}

/** An empty page that looks as large as this one of the file. */
function blankPage(source: SourcePdf, index: number, context: PDFContext) {
  const { entries } = source.pages[index];
  const { width, height } = visibleBox(source.context, (key) => entries.get(key));
  const turn = asNumber(source.context, entries.get(PDFName.of('Rotate'))) ?? 0;
  const dict = context.obj({ Type: 'Page', MediaBox: [0, 0, width, height], Resources: {} });
  dict.set(PDFName.of('Rotate'), PDFNumber.of(turn));
  return { ref: context.register(dict), dict };
}
