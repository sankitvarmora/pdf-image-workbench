import { readZip } from './read-picture';
import { readPdf } from './read-result';
import {
  download,
  expect,
  openWith,
  pick,
  sample,
  start,
  test,
  testBadPdfs,
  testTooLarge,
  watchForUploads,
} from './tool';

const slug = 'split-pdf';
const normal = sample('pdf/normal.pdf');
const large = sample('pdf/large.pdf');

test('saves every page as its own file', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal]);
  await start(page, 'Split PDF');
  const result = await download(page);

  expect(result.name).toBe('normal-split.zip');
  const files = readZip(result);
  expect(files.map(({ name }) => name)).toEqual(['normal-page-1.pdf', 'normal-page-2.pdf']);
  for (const [index, file] of files.entries()) {
    const pdf = await readPdf(file);
    expect(pdf.pages).toHaveLength(1);
    expect(pdf.pages[0]).toContain(`Section ${index + 1} of 2`);
    // Nothing of the other page is left in the file.
    expect(pdf.pages[0]).not.toContain(`Section ${2 - index} of 2`);
  }
  expectNoUploads();
});

test('takes out the pages I type', async ({ page }) => {
  await openWith(page, slug, [large]);
  await pick(page, 'How to split', 'Pages I choose');
  await expect(page.getByRole('button', { name: 'Split PDF' })).toBeDisabled();
  await page.getByLabel('Pages').fill('88-91');
  await expect(page.getByText('Type pages from 1 to 90, such as 1-3, 5.').first()).toBeVisible();
  await page.getByLabel('Pages').fill('88-90, 2');
  await page.getByRole('switch', { name: 'Put them in one PDF' }).click();
  await start(page, 'Split PDF');
  const result = await download(page);

  expect(result.name).toBe('large-pages.pdf');
  const { pages } = await readPdf(result);
  expect(pages).toHaveLength(4);
  expect(pages[0]).toContain('Section 88 of 90');
  expect(pages[3]).toContain('Section 2 of 90');
});

test('splits a large file in groups', async ({ page }) => {
  await openWith(page, slug, [large]);
  await pick(page, 'How to split', 'Groups of pages');
  await page.getByLabel('Pages in each file').fill('40');
  await start(page, 'Split PDF');
  const files = readZip(await download(page));
  expect(files.map(({ name }) => name)).toEqual([
    'large-pages-1-40.pdf',
    'large-pages-41-80.pdf',
    'large-pages-81-90.pdf',
  ]);
  expect((await readPdf(files[2])).pages[0]).toContain('Section 81 of 90');
});

testBadPdfs(slug, 'Split PDF');
testTooLarge(slug, 'pdf');
