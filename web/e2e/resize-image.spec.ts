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

const slug = 'resize-image';
const corners = sample('image/corners.png');
const clear = sample('image/transparent.png');
const large = sample('image/large.jpg');

test('fits a picture in a width', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [corners]);
  await expect(page.getByText('Now 400 × 200 pixels.')).toBeVisible();
  await page.getByLabel('Width').fill('100');
  await start(page, 'Resize 1 file');
  const result = await download(page);

  expect(result.name).toBe('corners-resized.png');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([100, 50]);
  expectColor(picture.corners.topLeft, 'red');
  expectNoUploads();
});

test('stretches to the exact size', async ({ page }) => {
  await openWith(page, slug, [clear]);
  await page.getByRole('switch', { name: 'Keep the shape' }).click();
  await page.getByLabel('Width').fill('300');
  await expect(page.getByRole('button', { name: 'Resize 1 file' })).toBeDisabled();
  await page.getByLabel('Height').fill('300');
  await start(page, 'Resize 1 file');
  const picture = await readPicture(page, await download(page));
  expect([picture.width, picture.height]).toEqual([300, 300]);
  expectColor(picture.corners.topLeft, 'clear');
  expectColor(picture.corners.topRight, 'green');
});

test('resizes several by percent, also a large one', async ({ page }) => {
  await openWith(page, slug, [corners, large]);
  await pick(page, 'How to resize', 'By percent');
  await page.getByLabel('New size').fill('25');
  await start(page, 'Resize 2 files');
  const [first, second] = readZip(await download(page));
  expect((await readPicture(page, first)).width).toBe(100);
  const picture = await readPicture(page, second);
  expect([picture.width, picture.height]).toEqual([1500, 1000]);
});

test('says what is wrong with a size', async ({ page }) => {
  await openWith(page, slug, [corners]);
  await page.getByLabel('Width').fill('99999');
  await expect(page.getByText('Type a number from 1 to 16000.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resize 1 file' })).toBeDisabled();
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
});

testTooLarge(slug, 'png');
