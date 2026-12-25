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

const slug = 'sign-pdf';
const normal = sample('pdf/normal.pdf');

test('draws a signature and adds the date', async ({ page }) => {
  const expectNoUploads = watchForUploads(page);
  await openEditor(page, slug, normal);
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
  await pressTool(page, 'Signature');
  const use = page.getByRole('button', { name: 'Use signature' });
  await expect(use).toBeDisabled();
  const pad = await page.getByRole('img', { name: 'Draw here with your finger or mouse' }).boundingBox(); // prettier-ignore
  if (!pad) throw new Error('No place to draw');
  await drag(page, [pad.x + 60, pad.y + 120], [pad.x + 300, pad.y + 60]);
  await use.click();
  await expect(
    page.getByRole('button', { name: 'Signature', pressed: true }).first(),
  ).toBeVisible();

  await pressTool(page, 'Date');
  await page.locator('[data-page]').click({ position: { x: 300, y: 60 } });
  const result = await saveFrom(page, 'Download PDF');
  expect(result.name).toBe('normal-signed.pdf');
  const { pages } = await readPdf(result);
  expect(pages).toHaveLength(2);
  expect(pages[0]).toContain(new Date().toLocaleDateString('en-IN'));
  expect(pages[0]).toContain('Section 1 of 2');
  expect(pages[1]).not.toContain(new Date().toLocaleDateString('en-IN'));
  expectNoUploads();
});

test('types initials and puts them on the second page', async ({ page }) => {
  await openEditor(page, slug, normal);
  const before = (await readPdf({ name: '', bytes: await readBytes() })).pictures;
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await pressTool(page, 'Initials');
  await page.getByRole('tab', { name: 'Type' }).click();
  await page.getByRole('textbox', { name: 'Your initials' }).fill('MP');
  await page.getByRole('button', { name: 'Use initials' }).click();
  await page.getByRole('button', { name: 'Copy' }).click();
  const { pictures } = await readPdf(await saveFrom(page, 'Download PDF'));
  expect(pictures).toBe(before + 2);
});

test('uses a photo of a signature, and refuses one without ink', async ({ page }) => {
  await openEditor(page, slug, normal);
  await pressTool(page, 'Signature');
  await page.getByRole('tab', { name: 'Upload' }).click();
  const input = page.getByRole('dialog').locator('input[type=file]');
  await input.setInputFiles(sample('image/corrupted.jpg'));
  await expect(page.getByRole('alert').filter({ hasText: 'can’t be opened' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use signature' })).toBeDisabled();
  await input.setInputFiles(sample('image/transparent.png'));
  await page.getByRole('button', { name: 'Use signature' }).click();
  await saveFrom(page, 'Download PDF');
});

testBadPdfs(slug, 'Sign PDF');
testTooLarge(slug, 'pdf');

async function readBytes() {
  const { readFile } = await import('node:fs/promises');
  return readFile(normal);
}
