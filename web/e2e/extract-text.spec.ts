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

const slug = 'extract-text';
const text = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes);

test.describe.configure({ timeout: 180_000 });

/** A picture of the page, as a screenshot or a photo of it. */
async function takePicture(page: import('@playwright/test').Page, path: string) {
  await page.goto('about:blank');
  await page.setContent(
    '<body style="margin:0;font:32px sans-serif"><p>Meeting on Monday</p><p>Bring the invoice</p>',
  );
  await page.screenshot({ path, clip: { x: 0, y: 0, width: 640, height: 200 } });
}

test('reads a scan in English and Hindi, and copies the words', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const expectNoUploads = watchForUploads(page);
  await openWith(page, slug, [sample('pdf/scan.pdf')]);
  await start(page, 'Read 1 file');
  const result = await download(page, 120_000);
  expect(result.name).toBe('scan.txt');
  expect(text(result.bytes)).toContain('Quarterly report');
  expect(text(result.bytes).normalize()).toContain('भारत');

  await expect(page.getByLabel('The words we found')).toHaveValue(/Quarterly report/);
  await page.getByRole('button', { name: 'Copy text' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Quarterly report');
  expectNoUploads();
});

test('reads a picture and a PDF together, in order', async ({ page }, info) => {
  const picture = info.outputPath('note.png');
  await takePicture(page, picture);
  await openWith(page, slug, [picture, sample('pdf/normal.pdf')]);
  await pick(page, 'Language of the text', 'English');
  await start(page, 'Read 2 files');
  const result = await download(page, 120_000);
  expect(result.name).toBe('text.txt');
  const words = text(result.bytes);
  expect(words).toContain('Meeting on Monday');
  expect(words).toContain('Bring the invoice');
  // This PDF has text already, so nothing had to be guessed.
  expect(words).toContain('Section 1 of 2');
  expect(words.indexOf('note.png')).toBeLessThan(words.indexOf('normal.pdf'));
});

test('says when there are no words', async ({ page }) => {
  await openWith(page, slug, [sample('image/corners.png')]);
  await start(page, 'Read 1 file');
  await expect(page.getByRole('main').getByRole('alert')).toContainText('We found no words', {
    timeout: 90_000,
  });
});

testBadPdfs(slug, 'Read 1 file');
testTooLarge(slug, 'jpg');
