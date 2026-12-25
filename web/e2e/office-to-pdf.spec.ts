import { readPdf } from './read-result';
import {
  download,
  expect,
  expectFailure,
  needApi,
  openWith,
  sample,
  start,
  test,
  testTooLarge,
} from './tool';

test.beforeAll(needApi);

// Word, Excel and PowerPoint to PDF. They have no options.
const tools = [
  {
    slug: 'word-to-pdf',
    button: 'Word to PDF',
    folder: 'word',
    types: ['docx', 'doc'],
    pages: 2,
    // PDF readers leave out some Hindi vowel signs, so not the whole line.
    text: ['Section 1 of 2', 'Jaipur', 'Section 2 of 2', 'यह एक'],
    pictures: 1,
    largePages: 90,
    largeText: 'Section 90 of 90',
  },
  {
    slug: 'excel-to-pdf',
    button: 'Excel to PDF',
    folder: 'excel',
    types: ['xlsx', 'xls'],
    pages: 1,
    // The sum isn't in the file, only its formula.
    text: ['Order 20', 'Kochi', 'Sum of all orders', '2425'],
    pictures: 0,
    largePages: undefined,
    largeText: 'Order 4000',
  },
  {
    slug: 'powerpoint-to-pdf',
    button: 'PowerPoint to PDF',
    folder: 'powerpoint',
    types: ['pptx', 'ppt'],
    pages: 2,
    text: ['Slide 1 of 2', 'Slide 2 of 2'],
    pictures: 2,
    largePages: 50,
    largeText: 'Slide 50 of 50',
  },
];

for (const { slug, button, folder, types, ...expected } of tools) {
  const [newType, oldType] = types;
  test.describe(slug, () => {
    for (const file of [`normal.${newType}`, `normal-old.${oldType}`]) {
      test(`converts ${file}`, async ({ page }) => {
        await openWith(page, slug, [sample(`${folder}/${file}`)]);
        await start(page, button);
        const result = await download(page, 90_000);
        expect(result.name).toBe(file.replace(/\.\w+$/, '.pdf'));
        const pdf = await readPdf(result);
        expect(pdf.pages).toHaveLength(expected.pages);
        for (const text of expected.text) expect(pdf.pages.join('\n')).toContain(text);
        expect(pdf.pictures).toBe(expected.pictures);
      });
    }

    test(`converts large.${newType}`, async ({ page }) => {
      await openWith(page, slug, [sample(`${folder}/large.${newType}`)]);
      await start(page, button);
      const pdf = await readPdf(await download(page, 150_000));
      if (expected.largePages) expect(pdf.pages).toHaveLength(expected.largePages);
      expect(pdf.pages.join('\n')).toContain(expected.largeText);
    });

    test(`refuses corrupted.${newType}`, async ({ page }) => {
      await openWith(page, slug, [sample(`${folder}/corrupted.${newType}`)]);
      await expectFailure(page, button, "This file can't be opened. It may be damaged");
    });

    test(`refuses password.${newType}`, async ({ page }) => {
      await openWith(page, slug, [sample(`${folder}/password.${newType}`)]);
      await expectFailure(page, button, 'This file has a password. Unlock it first');
    });

    testTooLarge(slug, newType);
  });
}
