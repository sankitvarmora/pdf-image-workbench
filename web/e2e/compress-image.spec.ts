import { readFile } from 'node:fs/promises';
import { expectColor, readPicture, readZip } from './read-picture';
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

const slug = 'compress-image';
const normal = sample('image/normal.jpg');
const webp = sample('image/normal.webp');
const clear = sample('image/transparent.png');
const large = sample('image/large.jpg');

test('makes a photo smaller with the same size in pixels', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [normal]);
  await start(page, 'Compress 1 file');
  const result = await download(page);

  expect(result.name).toBe('normal-small.jpg');
  expect(result.bytes.length).toBeLessThan((await readFile(normal)).length * 0.8);
  expect((await readPicture(page, result)).width).toBe(1200);
  expectNoUploads();
});

for (const [size, limit] of [
  ['20 KB', 20_000],
  ['100 KB', 100_000],
] as const) {
  test(`gets every picture under ${size}`, async ({ page }) => {
    await openWith(page, slug, [normal, webp, large]);
    await pick(page, 'How to compress', 'Fit under a size');
    await pick(page, 'Largest size', size);
    await start(page, 'Compress 3 files');
    const files = readZip(await download(page));
    expect(files).toHaveLength(3);
    for (const file of files) {
      expect(file.bytes.length, file.name).toBeLessThanOrEqual(limit);
      await readPicture(page, file);
    }
    // Close to the limit, so the quality is as good as it can be.
    expect(files[0].bytes.length).toBeGreaterThan(limit * 0.7);
  });
}

test('takes a size of your own', async ({ page }) => {
  await openWith(page, slug, [normal]);
  await pick(page, 'How to compress', 'Fit under a size');
  await pick(page, 'Largest size', 'Another size');
  await page.getByLabel('Your size').fill('35');
  await start(page, 'Compress 1 file');
  expect((await download(page)).bytes.length).toBeLessThanOrEqual(35_000);
});

test('keeps a PNG clear', async ({ page }) => {
  await openWith(page, slug, [clear]);
  await pick(page, 'How to compress', 'Smaller file');
  await start(page, 'Compress 1 file');
  const picture = await readPicture(page, await download(page));
  expect(picture.type).toBe('png');
  expectColor(picture.corners.topLeft, 'clear');
  expectColor(picture.corners.topRight, 'green');
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
});

testTooLarge(slug, 'webp');
