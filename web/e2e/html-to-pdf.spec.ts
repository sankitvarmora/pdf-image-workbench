import { readPdf } from './read-result';
import {
  download,
  expect,
  expectFailure,
  needApi,
  openWith,
  pick,
  sample,
  start,
  test,
  testTooLarge,
} from './tool';

const slug = 'html-to-pdf';
const button = 'HTML to PDF';

test.beforeAll(needApi);

for (const type of ['html', 'mhtml']) {
  test(`converts normal.${type}`, async ({ page }) => {
    await openWith(page, slug, [sample(`html/normal.${type}`)]);
    await start(page, button);
    const result = await download(page, 90_000);
    expect(result.name).toBe('normal.pdf');
    const { pages, sizes, pictures } = await readPdf(result);
    expect(pages).toHaveLength(2);
    for (const text of ['A saved web page', 'Kochi', 'यह एक']) expect(pages[0]).toContain(text);
    expect(pages[1]).toContain('No script ran.');
    expect(pictures).toBe(1);
    // A4. Chromium rounds the paper to whole pixels first.
    expect(sizes[0][0]).toBeGreaterThanOrEqual(595);
    expect(sizes[0][0]).toBeLessThanOrEqual(596);
    expect(sizes[0][1]).toBe(842);
  });
}

test('uses the paper that was chosen', async ({ page }) => {
  await openWith(page, slug, [sample('html/normal.html')]);
  await pick(page, 'Paper size', 'US Letter');
  await pick(page, 'Which way up', 'Sideways');
  await start(page, button);
  const { sizes } = await readPdf(await download(page, 90_000));
  expect(sizes[0]).toEqual([792, 612]);
});

test('refuses a file that is no web page', async ({ page }) => {
  await openWith(page, slug, [sample('html/corrupted.html')]);
  await expectFailure(page, button, "File 1 isn't");
});

testTooLarge(slug, 'html');
