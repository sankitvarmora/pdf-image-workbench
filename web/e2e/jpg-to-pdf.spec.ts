import { readPdf } from './read-result';
import {
  download,
  expect,
  openWith,
  pick,
  sample,
  start,
  test,
  testTooLarge,
  thumbnail,
  watchForUploads,
} from './tool';

const slug = 'jpg-to-pdf';
const normal = sample('image/normal.jpg');
const turned = sample('image/turned.jpg');
const webp = sample('image/normal.webp');
const clear = sample('image/transparent.png');

test('puts every kind of picture on an A4 page', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal, turned, webp, clear]);
  await start(page, 'Convert 4 files');
  const result = await download(page);

  expect(result.name).toBe('pictures.pdf');
  // The camera and the place stay out.
  expect(Buffer.from(result.bytes).includes('Papertuck Camera')).toBe(false);
  const pdf = await readPdf(result);
  expect(pdf.pictures).toBe(4);
  expect(pdf.sizes).toHaveLength(4);
  for (const size of pdf.sizes) expect([...size].sort()).toEqual([595, 842]);
  // This one is wide once it's turned as the camera says.
  expect(pdf.sizes[1]).toEqual([842, 595]);
  expectNoUploads();
});

test('makes pages as large as the pictures, in the order shown', async ({ page }) => {
  await openWith(page, slug, [turned, webp]);
  await page.getByLabel('Save as').fill('My photos');
  await pick(page, 'Page size', 'Same as each picture');
  await page.getByRole('switch', { name: 'White border' }).click();
  await page.getByRole('button', { name: 'Sort A to Z' }).click();
  await expect(page.getByRole('article').first()).toHaveAccessibleName('normal.webp');
  await start(page, 'Convert 2 files');
  const result = await download(page);

  expect(result.name).toBe('My photos.pdf');
  const { sizes } = await readPdf(result);
  expect(sizes[0][0]).toBe(450);
  expect(sizes[1]).toEqual([300, 150]);
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
});

testTooLarge(slug, 'jpg');
