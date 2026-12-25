import { expectColor, readPicture } from './read-picture';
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

const slug = 'upscale-image';
const button = 'Upscale image';

test.describe.configure({ timeout: 180_000 });

test('makes a picture twice as large', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [sample('image/corners.png')]);
  await start(page, button);
  const result = await download(page, 120_000);
  expect(result.name).toBe('corners-2x.png');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([800, 400]);
  expectColor(picture.corners.topLeft, 'red');
  expectColor(picture.corners.topRight, 'green');
  expectColor(picture.corners.bottomLeft, 'blue');
  expectColor(picture.corners.bottomRight, 'yellow');
  expectNoUploads();
});

test('makes it 4 times larger, and keeps what is clear', async ({ page }) => {
  await openWith(page, slug, [sample('image/transparent.png')]);
  await pick(page, 'How much larger', '4 times');
  await start(page, button);
  const picture = await readPicture(page, await download(page, 150_000));
  expect([picture.width, picture.height]).toEqual([1600, 800]);
  expect(picture.corners.topLeft[3]).toBe(0);
  expectColor(picture.corners.bottomRight, 'yellow');
});

test('says when a picture is large already', async ({ page }) => {
  await openWith(page, slug, [sample('image/large.jpg')]);
  await expectFailure(page, button, 'This picture is large already');
});

testTooLarge(slug, 'jpg');
