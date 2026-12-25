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

const slug = 'add-watermark';
const corners = sample('image/corners.png');
const normal = sample('image/normal.jpg');

test('writes in the middle, and leaves the rest', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [corners]);
  await expect(page.getByRole('button', { name: 'Mark 1 file' })).toBeDisabled();
  await page.getByLabel('Your text').fill('███');
  await pick(page, 'Place', 'In the middle');
  await pick(page, 'Text color', 'Black');
  await start(page, 'Mark 1 file');
  const result = await download(page);

  expect(result.name).toBe('corners-watermark.png');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([400, 200]);
  expectColor(picture.corners.topLeft, 'red');
  expectColor(picture.corners.bottomRight, 'yellow');
  expect(picture.middle[0] + picture.middle[1] + picture.middle[2]).toBeLessThan(200);
  expectNoUploads();
});

test('marks several pictures all over, in Hindi', async ({ page }) => {
  await openWith(page, slug, [corners, normal]);
  await page.getByLabel('Your text').fill('मेरी दुकान');
  await pick(page, 'Place', 'All over the picture');
  await page.getByRole('switch', { name: 'Faint text' }).click();
  await start(page, 'Mark 2 files');
  const files = readZip(await download(page));
  expect(files.map(({ name }) => name)).toEqual(['corners-watermark.png', 'normal-watermark.jpg']);
  for (const file of files) await readPicture(page, file);
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
});

testTooLarge(slug, 'jpg');
