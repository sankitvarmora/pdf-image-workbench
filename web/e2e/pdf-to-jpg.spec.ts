import { readPicture, readZip } from './read-picture';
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

const slug = 'pdf-to-jpg';
const normal = sample('pdf/normal.pdf');
const large = sample('pdf/large.pdf');

test('makes a JPG of every page', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal]);
  await start(page, 'PDF to JPG');
  const result = await download(page);

  expect(result.name).toBe('normal-pictures.zip');
  const files = readZip(result);
  expect(files.map(({ name }) => name)).toEqual(['normal-page-1.jpg', 'normal-page-2.jpg']);
  const picture = await readPicture(page, files[0]);
  // US Letter at 150 pixels in an inch.
  expect(Math.abs(picture.width - 1275)).toBeLessThanOrEqual(1);
  expect(Math.abs(picture.height - 1650)).toBeLessThanOrEqual(1);
  // An empty page would pack to far less.
  expect(files[0].bytes.length).toBeGreaterThan(20_000);
  expectNoUploads();
});

test('makes one PNG for printing', async ({ page }) => {
  await openWith(page, slug, [large]);
  await pick(page, 'Kind of picture', 'PNG');
  await pick(page, 'Quality', 'For printing');
  await page.getByLabel('Pages').fill('5');
  await start(page, 'PDF to JPG');
  const result = await download(page);
  expect(result.name).toBe('large-page-5.png');
  expect(Math.abs((await readPicture(page, result)).width - 2550)).toBeLessThanOrEqual(1);
});

test('makes pictures of a large file', async ({ page }) => {
  await openWith(page, slug, [large]);
  await pick(page, 'Quality', 'For a screen');
  await start(page, 'PDF to JPG');
  expect(readZip(await download(page, 50_000))).toHaveLength(90);
});

testBadPdfs(slug, 'PDF to JPG');
testTooLarge(slug, 'pdf');
