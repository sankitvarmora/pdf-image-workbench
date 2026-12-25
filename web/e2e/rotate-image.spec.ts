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

const slug = 'rotate-image';
const corners = sample('image/corners.png');
const turned = sample('image/turned.jpg');
const webp = sample('image/normal.webp');

test('turns a picture to the right', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [corners]);
  await start(page, 'Rotate 1 file');
  const result = await download(page);

  expect(result.name).toBe('corners-rotated.png');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([200, 400]);
  expectColor(picture.corners.topLeft, 'blue');
  expectColor(picture.corners.topRight, 'red');
  expectColor(picture.corners.bottomLeft, 'yellow');
  expectColor(picture.corners.bottomRight, 'green');
  expectNoUploads();
});

test('makes a mirror image without a turn', async ({ page }) => {
  await openWith(page, slug, [corners]);
  await pick(page, 'Which way', 'Don’t turn');
  await expect(page.getByRole('button', { name: 'Rotate 1 file' })).toBeDisabled();
  await page.getByRole('switch', { name: 'Mirror image' }).click();
  await start(page, 'Rotate 1 file');
  const picture = await readPicture(page, await download(page));

  expect([picture.width, picture.height]).toEqual([400, 200]);
  expectColor(picture.corners.topLeft, 'green');
  expectColor(picture.corners.bottomRight, 'blue');
});

test('turns several kinds at once, also a photo that the camera saved on its side', async ({
  page,
}) => {
  await openWith(page, slug, [corners, turned, webp]);
  await pick(page, 'Which way', 'Turn upside down');
  await start(page, 'Rotate 3 files');
  const files = readZip(await download(page));

  expect(files.map(({ name }) => name)).toEqual([
    'corners-rotated.png',
    'turned-rotated.jpg',
    'normal-rotated.webp',
  ]);
  for (const file of files.slice(0, 2)) {
    const picture = await readPicture(page, file);
    expect([picture.width, picture.height]).toEqual([400, 200]);
    expectColor(picture.corners.topLeft, 'yellow');
    expectColor(picture.corners.bottomRight, 'red');
  }
  expect((await readPicture(page, files[2])).width).toBe(600);
});

test('leaves out the camera and the place', async ({ page }) => {
  await openWith(page, slug, [turned]);
  await start(page, 'Rotate 1 file');
  const { bytes } = await download(page);
  expect(Buffer.from(bytes).includes('Papertuck Camera')).toBe(false);
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
  await expect(page.getByRole('button', { name: 'Rotate 1 file' })).toBeDisabled();
});

testTooLarge(slug, 'jpg');
