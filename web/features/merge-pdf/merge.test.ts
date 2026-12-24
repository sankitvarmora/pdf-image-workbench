import {
  PDFRawStream,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRef,
  PDFString,
  type PDFObject,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { mergeFiles, type MergeSettings } from './merge';
import { asNumber, childDict, childItems, textKey } from '@/lib/pdf/pdf-objects';

const settings: MergeSettings = {
  pageSize: 'original',
  keepBookmarks: true,
  addPageNumbers: false,
};

/** Makes a PDF with one page for each size. `edit` adds what a test needs. */
async function makePdf(
  name: string,
  sizes: [number, number][],
  edit: (document: PDFDocument) => void = () => {},
) {
  const document = await PDFDocument.create();
  for (const size of sizes) document.addPage(size).drawText(name);
  edit(document);
  return new File([Uint8Array.from(await document.save())], name);
}

async function merge(files: File[], change: Partial<MergeSettings> = {}) {
  const merged = await mergeFiles(files, { ...settings, ...change }, () => {});
  return PDFDocument.load(await merged.arrayBuffer(), { updateMetadata: false });
}

function get(dict: PDFDict | undefined, key: string): PDFObject | undefined {
  return dict?.context.lookup(dict.get(PDFName.of(key)));
}

/** Bookmarks as [title, page number, children]. */
type Outline = [string | undefined, number, Outline[]];
function readOutline(document: PDFDocument, parent: PDFDict | undefined): Outline[] {
  const result: Outline[] = [];
  for (let item = childDict(parent, 'First'); item; item = childDict(item, 'Next')) {
    result.push([
      textKey(get(item, 'Title')),
      pageNumber(document, childItems(item, 'Dest')[0]),
      readOutline(document, item),
    ]);
  }
  return result;
}

const pageNumber = (document: PDFDocument, ref: PDFObject | undefined) =>
  document.getPages().findIndex((page) => page.ref === ref) + 1;

/** Adds "One", closed, with "Inside" in it, then "Two", which uses a named destination. */
function addBookmarks(document: PDFDocument) {
  const { context, catalog } = document;
  const [first, second] = document.getPages().map((page) => page.ref);
  const [root, one, inside, two] = [1, 2, 3, 4].map(() => context.nextRef());
  const title = (text: string) => PDFString.of(text);
  context.assign(root, context.obj({ First: one, Last: two, Count: 2 }));
  context.assign(
    one,
    context.obj({
      ...{ Title: title('One'), Parent: root, Next: two, Dest: [first, 'Fit'] },
      ...{ First: inside, Last: inside, Count: -1 },
    }),
  );
  context.assign(
    inside,
    context.obj({ Title: title('Inside'), Parent: one, Dest: [second, 'XYZ', 0, 100, null] }),
  );
  context.assign(
    two,
    context.obj({ Title: title('Two'), Parent: root, Prev: one, Dest: title('chapter-2') }),
  );
  catalog.set(PDFName.of('Outlines'), root);
  catalog.set(
    PDFName.of('Names'),
    context.obj({ Dests: { Names: [title('chapter-2'), { D: [second, 'FitH', 50] }] } }),
  );
}

function addField(document: PDFDocument) {
  document.getForm().createTextField('name').addToPage(document.getPage(0));
}

describe('mergeFiles', () => {
  it('joins pages in order and keeps their sizes', async () => {
    const files = [
      await makePdf('a', [[100, 200]]),
      await makePdf('b', [
        [300, 400],
        [500, 600],
      ]),
    ];
    const steps: number[] = [];
    const merged = await mergeFiles(files, settings, ({ percent }) => steps.push(percent ?? -1));
    const document = await PDFDocument.load(await merged.arrayBuffer());
    expect(document.getPages().map((page) => page.getWidth())).toEqual([100, 300, 500]);
    expect(steps).toEqual([...steps.slice(0, 3)].sort((a, b) => a - b).concat(-1));
  });

  it('fills in what pages get from the page tree', async () => {
    const file = await makePdf('a', [[100, 200]], (document) => {
      const tree = document.catalog.Pages();
      tree.set(PDFName.of('Rotate'), document.context.obj(90));
      document.getPage(0).node.delete(PDFName.of('Rotate'));
    });
    const document = await merge([file, file]);
    expect(document.getPages().map((page) => page.getRotation().angle)).toEqual([90, 90]);
  });

  it('keeps bookmarks, and points them at the right pages', async () => {
    const sizes: [number, number][] = [
      [100, 200],
      [100, 200],
    ];
    const file = await makePdf('a', sizes, addBookmarks);
    const document = await merge([await makePdf('plain', sizes), file, file]);
    const outlines = childDict(document.catalog, 'Outlines');
    expect(readOutline(document, outlines)).toEqual([
      ['One', 3, [['Inside', 4, []]]],
      ['Two', 4, []],
      ['One', 5, [['Inside', 6, []]]],
      ['Two', 6, []],
    ]);
    // "One" is closed, so what's in it doesn't count.
    expect(asNumber(document.context, get(outlines, 'Count'))).toBe(4);
    expect(document.getPageCount()).toBe(6);
  });

  it('leaves bookmarks out when asked', async () => {
    const file = await makePdf(
      'a',
      [
        [1, 1],
        [1, 1],
      ],
      addBookmarks,
    );
    const document = await merge([file, file], { keepBookmarks: false });
    expect(document.catalog.has(PDFName.of('Outlines'))).toBe(false);
  });

  it('survives bookmarks that lead back to themselves', async () => {
    const file = await makePdf(
      'a',
      [
        [1, 1],
        [1, 1],
      ],
      (document) => {
        addBookmarks(document);
        const first = childDict(childDict(document.catalog, 'Outlines'), 'First');
        first?.set(PDFName.of('Next'), document.context.getObjectRef(first) as PDFRef);
      },
    );
    const document = await merge([file]);
    expect(readOutline(document, childDict(document.catalog, 'Outlines'))).toHaveLength(1);
  });

  it('keeps links between pages, without a chain of any length failing', async () => {
    const count = 3000;
    const file = await makePdf('a', Array(count).fill([100, 100]), (document) => {
      const pages = document.getPages();
      pages.forEach(({ node }, index) => {
        const next = pages[(index + 1) % count].ref;
        const link = document.context.obj({
          ...{ Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 10, 10] },
          Dest: [next, 'Fit'],
        });
        node.set(PDFName.of('Annots'), document.context.obj([document.context.register(link)]));
      });
    });
    const document = await merge([file, file]);
    expect(document.getPageCount()).toBe(count * 2);
    const link = document.context.lookup(childItems(document.getPage(count).node, 'Annots')[0]);
    expect(link).toBeInstanceOf(PDFDict);
    expect(childItems(link as PDFDict, 'Dest')[0]).toBe(document.getPage(count + 1).ref);
  }, 20_000);

  it('makes pages A4, turned the way they were, and moves links with them', async () => {
    const file = await makePdf('a', [[200, 100]], (document) => {
      const page = document.getPage(0);
      page.node.set(
        PDFName.of('Annots'),
        document.context.obj([
          { Subtype: 'Link', Rect: [0, 0, 200, 100], Dest: [page.ref, 'XYZ', 0, 100, 0] },
        ]),
      );
    });
    const document = await merge([file], { pageSize: 'a4' });
    const page = document.getPage(0);
    expect(page.getSize()).toEqual({ width: 841.89, height: 595.28 });
    const link = document.context.lookup(childItems(page.node, 'Annots')[0]) as PDFDict;
    const numbers = (key: string) =>
      childItems(link, key).map((item) => Math.round(asNumber(document.context, item) ?? -1) + 0);
    // Scaled by 4.2, with an equal gap above and below.
    expect(numbers('Rect')).toEqual([0, 87, 842, 508]);
    expect(numbers('Dest').slice(2)).toEqual([0, 508, 0]);
  });

  it('numbers every page across the files', async () => {
    const file = await makePdf('a', [
      [100, 200],
      [100, 200],
    ]);
    const document = await merge([file, file], { addPageNumbers: true });
    const numbers = document.getPages().map(({ node }) => {
      const stream = document.context.lookup(childItems(node, 'Contents').at(-1));
      const text = stream instanceof PDFRawStream ? stream.getContentsString() : '';
      return /\((\d+)\) Tj/.exec(text)?.[1];
    });
    expect(numbers).toEqual(['1', '2', '3', '4']);
  });

  it('keeps form fields apart when files use the same name', async () => {
    const file = await makePdf('a', [[300, 300]], addField);
    const document = await merge([file, file, file]);
    const names = document
      .getForm()
      .getFields()
      .map((field) => field.getName());
    expect(names).toEqual(['name', 'name_2', 'name_3']);
  });

  it('names the file that is damaged or locked', async () => {
    const good = await makePdf('good.pdf', [[100, 100]]);
    const damaged = new File(['%PDF-1.7 nothing here'], 'bad.pdf');
    await expect(merge([good, damaged])).rejects.toThrow(/^bad\.pdf is damaged/);

    const locked = await makePdf('locked.pdf', [[100, 100]], ({ context }) => {
      context.trailerInfo.Encrypt = context.register(context.obj({ Filter: 'Standard' }));
    });
    await expect(merge([good, locked])).rejects.toThrow(/^locked\.pdf has a password/);
  });
});
