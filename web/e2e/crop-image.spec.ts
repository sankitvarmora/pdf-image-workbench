import type { Page } from '@playwright/test';
import { expectColor, readPicture } from './read-picture';
import {
  drag,
  expect,
  openEditor,
  openWith,
  sample,
  saveFrom,
  test,
  testTooLarge,
  thumbnail,
  watchForUploads,
} from './tool';

const slug = 'crop-image';
const corners = sample('image/corners.png');

/** Drags a part of the frame by a share of the picture. */
async function pull(page: Page, name: string, right: number, down: number) {
  const area = await page.locator('[data-crop-area]').boundingBox();
  const grip = await page.getByRole('button', { name }).boundingBox();
  if (!area || !grip) throw new Error('No frame');
  const from: [number, number] = [grip.x + grip.width / 2, grip.y + grip.height / 2];
  await drag(page, from, [from[0] + right * area.width, from[1] + down * area.height]);
}

test('keeps the part inside the frame', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openEditor(page, slug, corners);
  await expect(page.getByText('400 × 200 px')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download image' })).toBeDisabled();
  await pull(page, 'Bottom right corner', -0.5, -0.5);
  await pull(page, 'Move the frame', 0.5, 0);
  const result = await saveFrom(page, 'Download image');

  expect(result.name).toBe('corners-cropped.png');
  const picture = await readPicture(page, result);
  expect(Math.abs(picture.width - 200)).toBeLessThanOrEqual(2);
  expect(Math.abs(picture.height - 100)).toBeLessThanOrEqual(2);
  for (const color of Object.values(picture.corners)) expectColor(color, 'green');
  expectNoUploads();
});

test('crops to an exact shape', async ({ page }) => {
  await openEditor(page, slug, sample('image/normal.webp'));
  await page.getByRole('button', { name: 'Square' }).click();
  await pull(page, 'Top left corner', 0.1, 0.1);
  const picture = await readPicture(page, await saveFrom(page, 'Download image'));
  expect(picture.type).toBe('webp');
  expect(Math.abs(picture.width - picture.height)).toBeLessThanOrEqual(1);
});

test('starts from the photo as people see it', async ({ page }) => {
  await openEditor(page, slug, sample('image/turned.jpg'));
  await pull(page, 'Right edge', -0.5, 0);
  const picture = await readPicture(page, await saveFrom(page, 'Download image'));
  expectColor(picture.corners.topLeft, 'red');
  expectColor(picture.corners.bottomRight, 'blue');
});

test('refuses a damaged picture', async ({ page }) => {
  const path = sample('image/corrupted.jpg');
  await openWith(page, slug, [path]);
  await expect(thumbnail(page, path).getByRole('alert')).toHaveText("Can't be read");
  await expect(page.getByRole('button', { name: 'Crop image' })).toBeDisabled();
});

testTooLarge(slug, 'jpg');
