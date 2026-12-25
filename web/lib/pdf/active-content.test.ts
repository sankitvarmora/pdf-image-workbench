import { PDFDocument, PDFName, type PDFDict } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { compressFile } from '@/features/compress-pdf/compress';
import { mergeFiles } from '@/features/merge-pdf/merge';
import { removeActive } from './active-content';

const script = (text: string) => ({ S: 'JavaScript', JS: text });

/** A PDF that tries every way to run something. */
async function makePdf(isForm: boolean) {
  const document = await PDFDocument.create();
  const page = document.addPage([300, 300]);
  const { context, catalog } = document;
  const add = (value: object) => context.register(context.obj(value as never));

  catalog.set(PDFName.of('OpenAction'), add(script('bad-open')));
  catalog.set(PDFName.of('AA'), context.obj({ WC: script('bad-close') } as never));
  const names = { JavaScript: { Names: [] as unknown[] } };
  names.JavaScript.Names.push(PDFName.of('x'), add(script('document-script')));
  catalog.set(PDFName.of('Names'), context.obj(names as never));
  page.node.set(PDFName.of('AA'), context.obj({ O: script('bad-page') } as never));

  const link = { Type: 'Annot', Subtype: 'Link', Rect: [0, 0, 9, 9] };
  const annotations = [
    add({ ...link, A: script('bad-link') }),
    add({ ...link, A: { S: 'Launch', F: 'bad-program' } }),
    add({ ...link, A: { S: 'URI', URI: PDFName.of('good-link'), Next: script('bad-next') } }),
    add({ ...link, A: { S: 'Rendition', JS: PDFName.of('bad-video') } }),
    add({ ...link, AA: { E: script('bad-hover') } }),
  ];
  if (isForm) {
    const field = add({
      ...{ Type: 'Annot', Subtype: 'Widget', FT: 'Tx', T: PDFName.of('total'), Rect: [0, 0, 9, 9] },
      AA: { C: script('good-total'), PO: script('bad-field'), K: { S: 'Launch', F: 'bad-key' } },
    });
    annotations.push(field);
    catalog.set(PDFName.of('AcroForm'), context.obj({ Fields: [field] }));
  }
  page.node.set(PDFName.of('Annots'), context.obj(annotations));
  return new File([Uint8Array.from(await document.save())], 'a.pdf');
}

/** Every dictionary of the file as text. */
async function textOf(blob: Blob) {
  const { context } = await PDFDocument.load(await blob.arrayBuffer(), { updateMetadata: false });
  return context
    .enumerateIndirectObjects()
    .map(([, object]) => String(object))
    .join('\n');
}

const merge = async (isForm: boolean) =>
  textOf(
    await mergeFiles(
      [await makePdf(isForm), await makePdf(isForm)],
      { pageSize: 'original', keepBookmarks: true, addPageNumbers: false },
      () => {},
    ),
  );
const compress = async (isForm: boolean) =>
  textOf(
    await compressFile(
      await makePdf(isForm),
      { preset: 'recommended' },
      async () => undefined as never,
      () => {},
    ),
  );

describe.each([
  ['a merged file', merge],
  ['a compressed file', compress],
])('%s', (_, make) => {
  it('has no scripts or programs, and keeps its links', async () => {
    const text = await make(false);
    expect(text).not.toMatch(/bad-|document-script|\/Launch|\/JavaScript/);
    expect(text).toContain('good-link');
  });

  it('keeps the scripts that a form needs, but not those that run by themselves', async () => {
    const text = await make(true);
    expect(text).not.toContain('bad-');
    expect(text).toContain('good-total');
  });
});

it('leaves fonts and pictures with the name of an event', async () => {
  const { context } = await PDFDocument.create();
  const fonts = context.obj({ PO: { Type: 'Font' }, AA: { Type: 'Font' } }) as PDFDict;
  removeActive(fonts);
  expect(fonts.keys()).toHaveLength(2);
});
