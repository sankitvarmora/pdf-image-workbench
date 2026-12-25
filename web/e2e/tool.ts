import { test as base, expect, type Locator, type Page } from '@playwright/test';
import { readFile, truncate, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

export { expect };

/** The path of a file in /test-files, such as "pdf/normal.pdf". */
export const sample = (path: string) =>
  fileURLToPath(new URL(`../../test-files/${path}`, import.meta.url));

interface Fixtures {
  noBrokenPage: void;
}

export const test = base.extend<Fixtures>({
  // For every test: no script of the page may fail, and nothing may need an address that our
  // Content-Security-Policy refuses. See lib/security-headers.ts.
  noBrokenPage: [
    async ({ page }, run) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (/Content Security Policy/i.test(message.text())) errors.push(message.text());
      });
      await run();
      expect(errors, 'errors in the page').toEqual([]);
    },
    { auto: true },
  ],
});

/** Fails unless the page only loads its own files, so nobody's document can leave the device. */
export function watchForUploads(page: Page) {
  const site = new URL(test.info().project.use.baseURL ?? '').origin;
  const others: string[] = [];
  page.on('request', (request) => {
    const { protocol, origin } = new URL(request.url());
    const isLocal = protocol === 'blob:' || protocol === 'data:';
    if (!isLocal && (request.method() !== 'GET' || origin !== site)) {
      others.push(`${request.method()} ${request.url()}`);
    }
  });
  return () => expect(others, 'requests that could carry a file').toEqual([]);
}

/** Skips the wait for a job that can't come. */
export async function needApi() {
  // A build with a converter, or the live site, doesn't use the API.
  if (process.env.SITE_TO_TEST || process.env.NEXT_PUBLIC_CONVERTER_URL) return;
  const url = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
  const ready = await fetch(`${url}/readyz`).then(
    (response) => response.ok,
    () => false,
  );
  if (!ready) {
    throw new Error(`No API at ${url}. Start it in /api with "docker compose up --build --wait".`);
  }
}

const main = (page: Page) => page.getByRole('main');
export const thumbnail = (page: Page, path: string) =>
  main(page).getByRole('article', { name: basename(path), exact: true });

/** Opens a tool and gives it files. Waits until `sign` shows, by default all the files. */
export async function openWith(page: Page, slug: string, paths: string[], sign?: Locator) {
  await page.goto(`/${slug}`);
  const shown = sign ?? thumbnail(page, paths[0]).first();
  // The page takes files only once its script runs, so try again if nothing happened.
  await expect(async () => {
    if (!(await shown.isVisible())) {
      await main(page).locator('input[type=file]').first().setInputFiles(paths, { timeout: 1000 });
    }
    await expect(shown).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 30_000 });
  if (!sign) await expect(main(page).getByRole('article')).toHaveCount(paths.length);
}

/** Picks from one of the dropdown menus in the options. */
export async function pick(page: Page, label: string, option: string) {
  await main(page).getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
  await expect(main(page).getByRole('combobox', { name: label })).toHaveText(option);
}

export async function start(page: Page, button: string) {
  const run = main(page).getByRole('button', { name: button, exact: true });
  await expect(run).toBeEnabled({ timeout: 30_000 });
  await run.click();
}

export interface Result {
  name: string;
  bytes: Uint8Array;
}

/** Waits until the tool is done, then downloads the file as a person does. */
export async function download(page: Page, timeout = 40_000): Promise<Result> {
  const ready = main(page).getByRole('heading', { name: /^Your .+ is ready$/ });
  const failed = main(page).getByRole('heading', { name: / stopped/ });
  await expect(ready.or(failed)).toBeVisible({ timeout });
  if (await failed.isVisible()) {
    throw new Error(`The tool failed: ${await main(page).getByRole('alert').innerText()}`);
  }
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    main(page)
      .getByRole('button', { name: /^Download / })
      .click(),
  ]);
  await expect(main(page).getByRole('heading', { name: 'Saved to your downloads' })).toBeVisible();
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

/** Opens a file in a tool that has an editor. */
export const openEditor = (page: Page, slug: string, path: string) =>
  openWith(page, slug, [path], page.getByRole('toolbar'));

/** Saves from an editor, where one button makes the file and downloads it. */
export async function saveFrom(
  page: Page,
  button: 'Download PDF' | 'Download image',
): Promise<Result> {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 40_000 }),
    start(page, button),
  ]);
  await expect(main(page).getByRole('heading', { name: 'Saved to your downloads' })).toBeVisible();
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

/** Presses a button in the row of tools of an editor. */
export const pressTool = (page: Page, name: string) =>
  page.getByRole('toolbar').getByRole('button', { name, exact: true }).click();

/** Drags from one place on the screen to another, in small steps as a hand does. */
export async function drag(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(...to, { steps: 4 });
  await page.mouse.up();
}

/** Starts the tool, and expects it to stop with this message. */
export async function expectFailure(page: Page, button: string, message: string) {
  await start(page, button);
  await expect(main(page).getByRole('heading', { name: / stopped/ })).toBeVisible({
    timeout: 40_000,
  });
  await expect(main(page).getByRole('alert')).toContainText(message);
  await expect(main(page).getByRole('alert')).toContainText('Your original file is unchanged.');
}

/** Expects a tool for PDFs to refuse the damaged and the locked samples before it starts. */
export function testBadPdfs(slug: string, button: string, others: string[] = []) {
  for (const [file, message] of [
    ['corrupted', "Can't be read"],
    ['password', 'Has a password. Unlock it first.'],
    ['password-to-edit', 'Has a password. Unlock it first.'],
  ]) {
    test(`refuses ${file}.pdf`, async ({ page }) => {
      const path = sample(`pdf/${file}.pdf`);
      await openWith(page, slug, [path, ...others]);
      await expect(thumbnail(page, path).getByRole('alert')).toHaveText(message);
      await expect(main(page).getByRole('button', { name: button, exact: true })).toBeDisabled();
    });
  }
}

/** Expects a tool to refuse a file over the limit of 100 MB. It isn't in /test-files. */
export function testTooLarge(slug: string, extension: string) {
  test('refuses a file over 100 MB', async ({ page }, info) => {
    const path = info.outputPath(`huge.${extension}`);
    await writeFile(path, '');
    await truncate(path, 100 * 1024 * 1024 + 1);
    const sign = main(page).getByText(`huge.${extension} is too large`);
    await openWith(page, slug, [path], sign);
    await expect(main(page).getByRole('article')).toHaveCount(0);
  });
}
