import type { Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { degrees, PDFDocument } from 'pdf-lib';
import { findText, readPdf } from './read-result';
import {
  drag,
  expect,
  openEditor,
  pressTool,
  sample,
  saveFrom,
  test,
  testBadPdfs,
  testTooLarge,
  watchForUploads,
} from './tool';

const slug = 'edit-pdf';
// Room for the parts of the page that the tests press.
test.use({ viewport: { width: 1440, height: 1000 } });

/** Where the page is on the screen, and how many pixels a point has. */
async function stage(page: Page, width: number) {
  await expect(page.locator('[data-page] canvas')).toBeVisible();
  const box = await page.locator('[data-page]').boundingBox();
  if (!box) throw new Error('No page');
  return {
    scale: box.width / width,
    at: (x: number, y: number): [number, number] => [box.x + x, box.y + y],
  };
}

test('adds text, marks, drawings, shapes and a picture', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openEditor(page, slug, sample('pdf/normal.pdf'));
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  const { at } = await stage(page, 612);

  await pressTool(page, 'Text');
  await page.mouse.click(...at(400, 300));
  await page.keyboard.type('Paid (in full)');
  await pressTool(page, 'Text');
  await page.mouse.click(...at(400, 350));
  await page.keyboard.type('धन्यवाद');
  for (const [name, y] of [
    ['Highlight', 400],
    ['Draw', 430],
    ['Rectangle', 460],
    ['Ellipse', 490],
    ['Line', 520],
    ['Arrow', 550],
  ] as const) {
    await pressTool(page, name);
    await drag(page, at(300, y), at(420, y + 20));
  }
  await pressTool(page, 'Select');
  await page.locator('main input[type=file]').first().setInputFiles(sample('image/turned.jpg'));
  await expect(page.getByText('Added to this page')).toBeVisible();
  await expect(page.getByRole('button', { name: '1, 9 added' })).toBeVisible();
  const result = await saveFrom(page, 'Download PDF');

  expect(result.name).toBe('normal-edited.pdf');
  const { pages, pictures } = await readPdf(result);
  expect(pages[0]).toContain('Section 1 of 2');
  expect(pages[0]).toContain('Paid (in full)');
  // The Hindi text and the photo, next to the one that was there.
  expect(pictures).toBe(3);
  expectNoUploads();
});

for (const rotate of [0, 90, 180, 270]) {
  test(`puts text where I pressed on a page turned by ${rotate}`, async ({ page }, info) => {
    const document = await PDFDocument.create();
    document.addPage([500, 400]).setRotation(degrees(rotate));
    const path = info.outputPath('turned.pdf');
    await writeFile(path, await document.save());

    await openEditor(page, slug, path);
    const { at, scale } = await stage(page, rotate % 180 === 0 ? 500 : 400);
    await pressTool(page, 'Text');
    await page.mouse.click(...at(120, 90));
    await page.keyboard.type('Here');
    const [x, y] = await findText(await saveFrom(page, 'Download PDF'), 'Here');
    expect(Math.abs(x - 120 / scale)).toBeLessThan(2);
    // The pointer is in the middle of the line, and the letters stand a bit below it.
    expect(y - 90 / scale).toBeGreaterThan(2);
    expect(y - 90 / scale).toBeLessThan(8);
  });
}

test('moves, resizes, deletes and undoes', async ({ page }) => {
  await openEditor(page, slug, sample('pdf/normal.pdf'));
  const { at } = await stage(page, 612);
  await pressTool(page, 'Rectangle');
  await drag(page, at(200, 300), at(300, 360));
  const item = page.locator('[data-page]').getByRole('button', { name: 'Rectangle' });
  const size = async () => {
    const box = await item.boundingBox();
    return box && [box.width, box.height].map(Math.round);
  };
  expect(await size()).toEqual([100, 60]);
  await drag(page, at(250, 330), at(350, 430));
  await drag(page, at(402, 462), at(442, 502));
  await expect.poll(size).toEqual([140, 100]);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(size).toEqual([100, 60]);
  await page.locator('[data-page]').getByRole('button', { name: 'Delete' }).click();
  await expect(item).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(item).toHaveCount(1);
});

test('works with a finger on a phone', async ({ browser }) => {
  const context = await browser.newContext({
    ...{ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true },
    baseURL: 'http://localhost:3000',
  });
  const page = await context.newPage();
  await openEditor(page, slug, sample('pdf/large.pdf'));
  await page.getByRole('button', { name: 'Next page' }).tap();
  await expect(page.getByText('Page 2 of 90')).toBeVisible();
  await page.getByRole('toolbar').getByRole('button', { name: 'Text', exact: true }).tap();
  // After the tap, because it can scroll the page.
  const { at } = await stage(page, 612);
  await page.touchscreen.tap(...at(100, 200));
  await page.getByLabel('Your text').fill('From my phone');
  const { pages } = await readPdf(await saveFrom(page, 'Download PDF'));
  expect(pages[1]).toContain('From my phone');
  await context.close();
});

testBadPdfs(slug, 'Edit PDF');
testTooLarge(slug, 'pdf');
