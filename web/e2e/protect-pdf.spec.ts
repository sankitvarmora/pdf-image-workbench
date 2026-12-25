import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { Page } from '@playwright/test';
import {
  download,
  expect,
  openWith,
  sample,
  start,
  test,
  testBadPdfs,
  testTooLarge,
  thumbnail,
  watchForUploads,
  type Result,
} from './tool';

const slug = 'protect-pdf';

async function countPages({ bytes }: Result, password?: string) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    password,
    verbosity: VerbosityLevel.ERRORS,
  });
  try {
    return (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
}

const type = async (page: Page, password: string, again = password) => {
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Type it again').fill(again);
};

for (const [file, count] of [
  ['normal', 2],
  ['large', 90],
] as const) {
  test(`locks ${file}.pdf`, async ({ page }) => {
    const expectNoUploads = watchForUploads(page);
    await openWith(page, slug, [sample(`pdf/${file}.pdf`)]);
    await type(page, 'मीना 2026!');
    await start(page, 'Protect PDF');
    const result = await download(page);

    expect(result.name).toBe(`${file}-protected.pdf`);
    await expect(countPages(result)).rejects.toThrow(/password/i);
    await expect(countPages(result, 'मीना 2025!')).rejects.toThrow(/password/i);
    expect(await countPages(result, 'मीना 2026!')).toBe(count);
    expectNoUploads();
  });
}

test('asks for a good password, twice', async ({ page }) => {
  const path = sample('pdf/normal.pdf');
  await openWith(page, slug, [path]);
  const button = page.getByRole('button', { name: 'Protect PDF', exact: true });
  await expect(thumbnail(page, path).getByText('2 pages')).toBeVisible();
  await expect(button).toBeDisabled();
  await type(page, '12345');
  await expect(button).toBeDisabled();
  await type(page, '123456', '123457');
  await expect(page.getByText('The two passwords are different.').first()).toBeVisible();
  await expect(button).toBeDisabled();
  // Once it can be read, once is enough.
  await page.getByRole('switch', { name: 'Show the password' }).click();
  await expect(button).toBeEnabled();
});

testBadPdfs(slug, 'Protect PDF');
testTooLarge(slug, 'pdf');
