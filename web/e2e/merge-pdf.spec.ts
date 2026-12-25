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
  thumbnail,
  watchForUploads,
} from './tool';

const slug = 'merge-pdf';
const normal = sample('pdf/normal.pdf');
const scan = sample('pdf/scan.pdf');
const large = sample('pdf/large.pdf');
const a4 = [595, 842];

test('merges two files', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal, scan]);
  await start(page, 'Merge 2 files');
  const result = await download(page);

  expect(result.name).toBe('merged.pdf');
  const pdf = await readPdf(result);
  expect(pdf.pages).toHaveLength(3);
  expect(pdf.pages[0]).toContain('Section 1 of 2');
  expect(pdf.pages[1]).toContain('Section 2 of 2');
  // The scan is a picture.
  expect(pdf.pages[2].trim()).toBe('');
  expect(pdf.hasBookmarks).toBe(true);
  expectNoUploads();
});

test('follows every option', async ({ page }) => {
  await openWith(page, slug, [scan, normal]);
  await page.getByRole('button', { name: 'Sort A to Z' }).click();
  await expect(page.getByRole('article').first()).toHaveAccessibleName('normal.pdf');
  await page.getByLabel('Save as').fill('My report');
  await pick(page, 'Page size', 'Make every page A4');
  await page.getByRole('switch', { name: 'Keep bookmarks' }).click();
  await page.getByRole('switch', { name: 'Add page numbers' }).click();
  await start(page, 'Merge 2 files');
  const result = await download(page);

  expect(result.name).toBe('My report.pdf');
  const pdf = await readPdf(result);
  expect(pdf.sizes).toEqual([a4, a4, a4]);
  expect(pdf.hasBookmarks).toBe(false);
  expect(pdf.pages[0]).toContain('Section 1 of 2');
  // The page of the scan has no other text.
  expect(pdf.pages[2].trim()).toMatch(/\b3\b/);
});

test('merges large files into one over 20 MB, which is kept on disk', async ({ page }) => {
  await openWith(page, slug, Array<string>(10).fill(large));
  await start(page, 'Merge 10 files');
  const result = await download(page);

  expect(result.bytes.length).toBeGreaterThan(20 * 1024 * 1024);
  const pdf = await readPdf(result);
  expect(pdf.pages).toHaveLength(900);
  expect(pdf.pages[899]).toContain('Section 90 of 90');
});

test('goes on without a file that was refused', async ({ page }) => {
  const corrupted = sample('pdf/corrupted.pdf');
  await openWith(page, slug, [normal, corrupted, scan]);
  await expect(thumbnail(page, corrupted).getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Remove corrupted.pdf' }).click();
  await start(page, 'Merge 2 files');
  expect((await readPdf(await download(page))).pages).toHaveLength(3);
});

testBadPdfs(slug, 'Merge 2 files', [normal]);
testTooLarge(slug, 'pdf');

test('takes a file that was added before the page’s script ran', async ({ page }) => {
  let letScriptsRun = () => {};
  const added = new Promise<void>((resolve) => (letScriptsRun = resolve));
  await page.route(/\/_next\/.*\.js/, async (route) => {
    await added;
    await route.continue();
  });
  await page.goto(`/${slug}`, { waitUntil: 'commit' });
  await page.getByRole('main').locator('input[type=file]').setInputFiles(sample('pdf/normal.pdf'));
  letScriptsRun();
  await expect(thumbnail(page, 'normal.pdf')).toBeVisible();
});
