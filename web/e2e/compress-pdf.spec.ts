import { statSync } from 'node:fs';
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

const slug = 'compress-pdf';
const button = 'Compress PDF';
const normal = sample('pdf/normal.pdf');
const large = sample('pdf/large.pdf');
const sizeOf = (path: string) => statSync(path).size;

test('makes a PDF smaller', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal]);
  await start(page, button);
  const result = await download(page);

  expect(result.name).toBe('normal-small.pdf');
  expect(result.bytes.length).toBeLessThan(sizeOf(normal));
  const pdf = await readPdf(result);
  expect(pdf.pages).toHaveLength(2);
  expect(pdf.pages[0]).toContain('Section 1 of 2');
  expect(pdf.pictures).toBe(1);
  expectNoUploads();
});

test('fits under a size from the list', async ({ page }) => {
  await openWith(page, slug, [normal]);
  await pick(page, 'How to compress', 'Fit under a size');
  await pick(page, 'Largest size', '100 KB');
  await start(page, button);
  const result = await download(page);
  expect(result.bytes.length).toBeLessThanOrEqual(100_000);
  expect((await readPdf(result)).pictures).toBe(1);
});

test('fits under a size that was typed', async ({ page }) => {
  await openWith(page, slug, [large]);
  await pick(page, 'How to compress', 'Fit under a size');
  await pick(page, 'Largest size', 'Another size');
  await page.getByLabel('Your size').fill('5');
  await expect(page.getByText('Type a size from 20 to 100000 KB.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: button, exact: true })).toBeDisabled();
  await page.getByLabel('Your size').fill('900');
  await start(page, button);
  const result = await download(page);
  expect(result.bytes.length).toBeLessThanOrEqual(900_000);
  expect((await readPdf(result)).pages).toHaveLength(90);
});

test('makes a large PDF smaller, by how much depends on the option', async ({ page }) => {
  const sizes: number[] = [];
  for (const mode of ['Better pictures', 'Smaller file']) {
    await openWith(page, slug, [large]);
    await pick(page, 'How to compress', mode);
    await start(page, button);
    const result = await download(page);
    const pdf = await readPdf(result);
    expect(pdf.pages).toHaveLength(90);
    expect(pdf.pictures).toBe(30);
    sizes.push(result.bytes.length);
  }
  const [better, smallest] = sizes;
  expect(better).toBeLessThanOrEqual(sizeOf(large));
  expect(smallest).toBeLessThan(better);
});

testBadPdfs(slug, button);
testTooLarge(slug, 'pdf');
