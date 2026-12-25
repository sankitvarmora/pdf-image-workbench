import { expectColor, readPicture } from './read-picture';
import {
  expect,
  openEditor,
  openWith,
  pressTool,
  sample,
  saveFrom,
  test,
  testTooLarge,
  thumbnail,
  watchForUploads,
} from './tool';

const slug = 'edit-image';
const corners = sample('image/corners.png');

test('turns, resizes and changes the colors', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openEditor(page, slug, corners);
  await pressTool(page, 'Rotate');
  await page.getByRole('button', { name: 'Turn right' }).click();
  await pressTool(page, 'Resize');
  await page.getByLabel('Width').fill('100');
  await page.getByLabel('Width').press('Enter');
  await expect(page.getByLabel('Height')).toHaveValue('200');
  await expect(page.getByText('100 × 200 px')).toBeVisible();
  const result = await saveFrom(page, 'Download image');

  expect(result.name).toBe('corners-edited.png');
  const picture = await readPicture(page, result);
  expect([picture.width, picture.height]).toEqual([100, 200]);
  expectColor(picture.corners.topLeft, 'blue');
  expectColor(picture.corners.bottomRight, 'green');

  await page.getByRole('button', { name: 'Keep editing' }).click();
  await pressTool(page, 'Filters');
  await page.getByRole('button', { name: 'Gray' }).click();
  const gray = await readPicture(page, await saveFrom(page, 'Download image'));
  const [red, green, blue] = gray.corners.topLeft;
  expect([green, blue]).toEqual([red, red]);
  expectNoUploads();
});

test('adjusts a large photo with the keyboard, and undoes it', async ({ page }) => {
  await openEditor(page, slug, sample('image/large.jpg'));
  await pressTool(page, 'Adjust');
  const slider = page.getByRole('slider', { name: 'Brightness' });
  await slider.press('End');
  await expect(slider).toHaveValue('100');
  const lighter = await readPicture(page, await saveFrom(page, 'Download image'));

  await page.getByRole('button', { name: 'Keep editing' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Download image' })).toBeDisabled();
  await pressTool(page, 'Rotate');
  await page.getByRole('button', { name: 'Mirror image' }).click();
  await page.getByRole('button', { name: 'Mirror image' }).click();
  await expect(page.getByRole('button', { name: 'Download image' })).toBeDisabled();
  await pressTool(page, 'Filters');
  await page.getByRole('button', { name: 'Vivid' }).click();
  const vivid = await readPicture(page, await saveFrom(page, 'Download image'));
  expect([vivid.width, vivid.height]).toEqual([lighter.width, lighter.height]);
  expect(lighter.middle[1]).toBeGreaterThan(vivid.middle[1]);
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
  await expect(page.getByRole('button', { name: 'Edit image' })).toBeDisabled();
});

testTooLarge(slug, 'jpg');
