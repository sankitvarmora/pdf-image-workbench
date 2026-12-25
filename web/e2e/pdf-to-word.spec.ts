import { readDocx } from './read-result';
import {
  download,
  expect,
  needApi,
  openWith,
  sample,
  start,
  test,
  testBadPdfs,
  testTooLarge,
} from './tool';

const slug = 'pdf-to-word';
const button = 'PDF to Word';

test.beforeAll(needApi);

for (const [file, texts] of [
  ['normal', ['Section 1 of 2', 'Jaipur', 'Section 2 of 2']],
  ['large', ['Section 1 of 90', 'Section 90 of 90']],
] as const) {
  test(`converts ${file}.pdf`, async ({ page }) => {
    await openWith(page, slug, [sample(`pdf/${file}.pdf`)]);
    await start(page, button);
    const result = await download(page, 150_000);
    expect(result.name).toBe(`${file}.docx`);
    const document = readDocx(result);
    for (const text of texts) expect(document).toContain(text);
  });
}

testBadPdfs(slug, button);
testTooLarge(slug, 'pdf');
