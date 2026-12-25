import { expectColor, readPicture, readZip } from './read-picture';
import {
  download,
  expect,
  expectFailure,
  openWith,
  pick,
  sample,
  start,
  test,
  testTooLarge,
  watchForUploads,
} from './tool';

const slug = 'heic-to-jpg';
const button = 'Convert 1 file';
// Chromium can't open HEVC, which phones use, so this one has the same tiles in AV1.
const photo = sample('heic/phone-av1.heic');

test('converts a photo, the right way up', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [photo]);
  await start(page, button);
  const result = await download(page);
  expect(result.name).toBe('phone-av1.jpg');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([1200, 600]);
  expectColor(picture.corners.topLeft, 'red');
  expectColor(picture.corners.topRight, 'green');
  expectColor(picture.corners.bottomLeft, 'blue');
  expectColor(picture.corners.bottomRight, 'yellow');
  expectNoUploads();
});

test('makes PNGs of several photos', async ({ page }) => {
  await openWith(page, slug, [photo, photo]);
  await pick(page, 'Kind of picture', 'PNG');
  await start(page, 'Convert 2 files');
  const files = readZip(await download(page));
  expect(files).toHaveLength(2);
  expect((await readPicture(page, files[1])).width).toBe(1200);
});

test('says when the device has no decoder for it', async ({ page }) => {
  // As in Firefox on many devices.
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, 'VideoDecoder'));
  await openWith(page, slug, [sample('heic/phone.heic')]);
  await expectFailure(page, button, 'This browser can’t open HEIC photos on this device');
});

testTooLarge(slug, 'heic');
