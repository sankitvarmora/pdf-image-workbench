import { PDFDocument, PDFName, PDFString } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { childDict } from '@/lib/pdf/pdf-objects';
import { groupEnding, groupPages, splitFile, type SplitSettings } from './split';

/** Three pages with different widths. Each has a form field, and a bookmark leads to the last. */
async function makeFile() {
  const document = await PDFDocument.create();
  const form = document.getForm();
  for (const number of [1, 2, 3]) {
    const page = document.addPage([number * 100, 200]);
    const field = form.createTextField(`field-${number}`);
    field.setText(`secret-${number}`);
    field.addToPage(page);
  }
  const { context, catalog } = document;
  const root = context.nextRef();
  const item = context.register(
    context.obj({
      ...{ Title: PDFString.of('Last'), Parent: root },
      Dest: [document.getPage(2).ref, 'Fit'],
    }),
  );
  context.assign(root, context.obj({ First: item, Last: item, Count: 1 }));
  catalog.set(PDFName.of('Outlines'), root);
  return new File([Uint8Array.from(await document.save())], 'form.pdf');
}

async function split(settings: SplitSettings) {
  const result = await splitFile(await makeFile(), settings, () => {});
  const document = await PDFDocument.load(await result.arrayBuffer(), { updateMetadata: false });
  return { result, document, widths: document.getPages().map((page) => page.getWidth()) };
}

describe('splitFile', () => {
  it('leaves nothing of the other pages in the file', async () => {
    const { result, document, widths } = await split({
      ...{ by: 'ranges', together: false },
      ranges: [[1, 1]],
    });
    expect(result.name).toBe('form-page-1.pdf');
    expect(widths).toEqual([100]);
    const fields = document.getForm().getFields();
    expect(fields.map((field) => field.getName())).toEqual(['field-1']);
    expect(document.getForm().getTextField('field-1').getText()).toBe('secret-1');
    expect(childDict(document.catalog, 'Outlines')).toBeUndefined();
    const objects = document.context.enumerateIndirectObjects().map(([, object]) => `${object}`);
    expect(objects.join('\n')).not.toMatch(/secret-[23]|field-[23]/);
  });

  it('keeps the bookmarks of the pages it takes', async () => {
    const { document } = await split({ by: 'ranges', ranges: [[3, 3]], together: true });
    expect(childDict(document.catalog, 'Outlines')).toBeDefined();
  });

  it('puts pages in the order typed, also twice', async () => {
    const { widths } = await split({
      ...{ by: 'ranges', together: true },
      ranges: [
        [3, 3],
        [1, 2],
        [1, 1],
      ],
    });
    expect(widths).toEqual([300, 100, 200, 100]);
  });

  it('makes a ZIP of several files', async () => {
    const zip = await splitFile(await makeFile(), { by: 'every', pages: 2 }, () => {});
    expect(zip.name).toBe('form-split.zip');
  });

  it('says so when a file is damaged', async () => {
    const file = new File(['%PDF-1.7 no'], 'bad.pdf');
    await expect(splitFile(file, { by: 'every', pages: 1 }, () => {})).rejects.toThrow('damaged');
  });
});

it('groups and names pages', () => {
  expect(groupPages(5, { by: 'every', pages: 2 })).toEqual([[0, 1], [2, 3], [4]]);
  expect(groupEnding([4])).toBe('-page-5');
  expect(groupEnding([1, 2, 3])).toBe('-pages-2-4');
  expect(groupEnding([1, 3])).toBe('-pages');
});
