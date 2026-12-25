import { readPdf } from './read-result';
import {
  download,
  expect,
  expectFailure,
  openWith,
  pick,
  sample,
  start,
  test,
  testBadPdfs,
  testTooLarge,
  watchForUploads,
} from './tool';

const slug = 'ocr-pdf';
const button = 'OCR PDF';
const scan = sample('pdf/scan.pdf');

// Reading is slow, and the first time the browser loads the reader too.
test.describe.configure({ timeout: 180_000 });

test('makes a scan searchable, in English and Hindi', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [scan]);
  await start(page, button);
  const result = await download(page, 90_000);
  expect(result.name).toBe('scan-searchable.pdf');
  const { pages, pictures } = await readPdf(result);
  expect(pages).toHaveLength(1);
  expect(pages[0]).toContain('Quarterly report');
  expect(pages[0]).toContain('भारत');
  expect(pictures).toBe(1);
  expectNoUploads();
});

test('saves only the text, in one language', async ({ page }) => {
  await openWith(page, slug, [scan]);
  await pick(page, 'Language of the scan', 'English');
  await pick(page, 'Save as', 'Text only');
  await start(page, button);
  const result = await download(page, 90_000);
  expect(result.name).toBe('scan.txt');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(result.bytes);
  expect(text).toContain('Quarterly report');
  // Read as English only.
  expect(text).not.toMatch(/[\u0900-\u097f]/);
});

test('reads a large scan', async ({ page }) => {
  await openWith(page, slug, [sample('pdf/scan-large.pdf')]);
  await pick(page, 'Language of the scan', 'English');
  await start(page, button);
  const { pages } = await readPdf(await download(page, 150_000));
  expect(pages).toHaveLength(12);
  for (const text of pages) expect(text).toContain('Quarterly report');
});

test('says when a PDF has text already', async ({ page }) => {
  await openWith(page, slug, [sample('pdf/large.pdf')]);
  await expectFailure(page, button, 'You can already select and search the words');
});

testBadPdfs(slug, button);
testTooLarge(slug, 'pdf');
