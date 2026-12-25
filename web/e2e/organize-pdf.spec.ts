import { readPdf } from './read-result';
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

const slug = 'organize-pdf';
const large = sample('pdf/large.pdf');

test('turns, copies, deletes and adds pages', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openEditor(page, slug, sample('pdf/normal.pdf'));
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Select page 2' }).click();
  await pressTool(page, 'Rotate right');
  await pressTool(page, 'Copy');
  await pressTool(page, 'Blank page');
  await page.getByRole('button', { name: 'Delete page 1' }).click();
  await expect(page.getByRole('heading', { name: '3 pages' })).toBeVisible();
  const result = await saveFrom(page, 'Download PDF');

  expect(result.name).toBe('normal-organized.pdf');
  const { pages, sizes } = await readPdf(result);
  expect(sizes).toEqual([
    [792, 612],
    [792, 612],
    [792, 612],
  ]);
  expect(pages[0]).toContain('Section 2 of 2');
  expect(pages.filter((text) => text.trim() === '')).toHaveLength(1);
  expect(pages.join()).not.toContain('Section 1 of 2');
  expectNoUploads();
});

test('moves a page by dragging, also in a large file', async ({ page }) => {
  await openEditor(page, slug, large);
  const middle = async (name: string): Promise<[number, number]> => {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    if (!box) throw new Error(`No ${name}`);
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  await drag(page, await middle('Move page 1'), await middle('Move page 3'));
  const { pages } = await readPdf(await saveFrom(page, 'Download PDF'));
  expect(pages).toHaveLength(90);
  expect(pages.slice(0, 3).map((text) => /Section (\d+)/.exec(text)?.[1])).toEqual(['2', '3', '1']);
});

test('undoes, does it again and keeps the changes after a download', async ({ page }) => {
  await openEditor(page, slug, sample('pdf/normal.pdf'));
  await page.getByRole('button', { name: 'Delete page 1' }).click();
  await expect(page.getByRole('heading', { name: '1 page' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: '2 pages' })).toBeVisible();
  await page.getByRole('button', { name: 'Redo' }).click();
  await saveFrom(page, 'Download PDF');
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('heading', { name: '1 page' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete page 1' }).click();
  await expect(page.getByText('Keep at least one page.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
});

testBadPdfs(slug, 'Organize PDF');
testTooLarge(slug, 'pdf');
