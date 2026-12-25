import type { Page } from '@playwright/test';
import { readPicture, readZip } from './read-picture';
import {
  download,
  expect,
  openWith,
  pick,
  sample,
  start,
  test,
  testTooLarge,
  watchForUploads,
} from './tool';

const slug = 'remove-background';

test.describe.configure({ timeout: 180_000 });

/** A drawing with one clear subject: a dark vase on a light wall. */
async function drawVase(page: Page, path: string) {
  await page.goto('about:blank');
  await page.setContent(`<body style="margin:0"><svg width="600" height="400">
    <rect width="600" height="400" fill="#dfe7ee"/><rect y="330" width="600" height="70" fill="#c9b79c"/>
    <path d="M270 80h60v40c70 40 70 180 10 230h-80c-60-50-60-190 10-230z" fill="#8c2f1f"/></svg>`);
  await page.screenshot({ path, clip: { x: 0, y: 0, width: 600, height: 400 } });
}

for (const quality of ['Best edges', 'Quick']) {
  test(`cuts out the subject: ${quality}`, async ({ page }, info) => {
    const path = info.outputPath('vase.png');
    await drawVase(page, path);
    const expectNoUploads = watchForUploads(page);
    await openWith(page, slug, [path]);
    await pick(page, 'Quality', quality);
    await start(page, 'Cut out 1 file');
    const result = await download(page, 120_000);
    expect(result.name).toBe('vase-no-background.png');
    const picture = await readPicture(page, result);
    expect([picture.width, picture.height]).toEqual([600, 400]);
    for (const color of Object.values(picture.corners)) expect(color[3]).toBeLessThan(10);
    expect(await alphaAt(page, result.bytes, 300, 200)).toBeGreaterThan(245);
    expectNoUploads();
  });
}

test('puts a white background behind several photos', async ({ page }, info) => {
  const path = info.outputPath('vase.png');
  await drawVase(page, path);
  await openWith(page, slug, [path, sample('image/normal.jpg')]);
  await pick(page, 'New background', 'White (JPG)');
  await pick(page, 'Quality', 'Quick');
  await start(page, 'Cut out 2 files');
  const files = readZip(await download(page, 120_000));
  expect(files.map(({ name }) => name)).toEqual([
    'vase-no-background.jpg',
    'normal-no-background.jpg',
  ]);
  const { corners } = await readPicture(page, files[0]);
  for (const color of Object.values(corners)) {
    for (const part of color.slice(0, 3)) expect(part).toBeGreaterThan(245);
  }
});

testTooLarge(slug, 'jpg');

function alphaAt(page: Page, bytes: Uint8Array, x: number, y: number): Promise<number> {
  return page.evaluate(
    async ([data, left, top]) => {
      const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0));
      const picture = await createImageBitmap(new Blob([bytes]));
      const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
      context.drawImage(picture, 0, 0);
      return context.getImageData(left, top, 1, 1).data[3];
    },
    [Buffer.from(bytes).toString('base64'), x, y] as const,
  );
}
