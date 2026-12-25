import axe, { type AxeResults } from 'axe-core';
import type { Page } from '@playwright/test';
import { liveTools } from '../lib/tools';
import {
  download,
  expect,
  openEditor,
  openWith,
  pressTool,
  sample,
  saveFrom,
  start,
  test,
  thumbnail,
} from './tool';

// Checks every kind of page with axe, in light and dark, on a phone and a wide screen. axe finds
// missing names, wrong roles and faint text. It can't tell if a page makes sense by ear.

const pages = [
  '/',
  '/tools',
  '/blog',
  '/blog/compress-pdf-under-100kb',
  '/html-to-pdf',
  '/help',
  '/about',
  '/privacy',
  '/terms',
  '/admin',
  '/no-such-page',
  ...liveTools.flatMap((tool) => [`/${tool.slug}`, `/hi/${tool.slug}`]),
];

const screens = [
  { name: 'phone', viewport: { width: 375, height: 812 } },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
] as const;

/** One line for each problem, so a failed test says where to look. */
async function problemsOn(page: Page): Promise<string[]> {
  // Not a script tag: the Content-Security-Policy refuses those.
  await page.evaluate(axe.source);
  const results = await page.evaluate(
    () => (window as unknown as { axe: typeof axe }).axe.run() as Promise<AxeResults>,
  );
  const problems = results.violations.flatMap((rule) =>
    rule.nodes.map((node) => `${rule.id}: ${node.target.join(' ')} ${node.any[0]?.message ?? ''}`),
  );
  return [...problems, ...(await page.evaluate(findLayoutProblems))];
}

/** Runs in the page. Finds sideways scrolling and controls under 44px, see DESIGN.md section 9. */
function findLayoutProblems(): string[] {
  const problems: string[] = [];
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth > clientWidth) problems.push(`scrolls sideways: ${scrollWidth}px wide`);
  const controls = 'a[href], button, select, summary, input:not([type=hidden]), [role=switch]';
  for (const control of document.querySelectorAll<HTMLElement>(controls)) {
    if (!control.checkVisibility({ visibilityProperty: true })) continue;
    // As large as what the person added. The list beside the page has a large button for each.
    if (control.matches('[data-page] [aria-pressed]')) continue;
    // A link in the middle of a text can't be taller than its line.
    if (getComputedStyle(control).display === 'inline') continue;
    // Shown only once it has focus, such as "Skip to content".
    if (getComputedStyle(control).clipPath !== 'none') continue;
    const { width, height } = (control.closest('label') ?? control).getBoundingClientRect();
    if (width < 43.5 || height < 43.5) {
      const name = control.getAttribute('aria-label') ?? control.textContent;
      problems.push(`too small to press: "${name}" ${Math.round(width)}×${Math.round(height)}px`);
    }
  }
  return problems;
}

for (const { name, viewport } of screens) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`${name}, ${colorScheme}`, () => {
      test.use({ viewport, colorScheme, contextOptions: { reducedMotion: 'reduce' } });

      for (const path of pages) {
        test(path, async ({ page }) => {
          await page.goto(path);
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          expect(await problemsOn(page)).toEqual([]);
        });
      }

      test('every step of a tool', async ({ page }) => {
        const files = [sample('pdf/normal.pdf'), sample('pdf/corrupted.pdf')];
        await openWith(page, 'merge-pdf', files);
        await expect(thumbnail(page, files[1]).getByRole('alert')).toBeVisible();
        expect(await problemsOn(page), 'with a damaged file').toEqual([]);

        await openWith(page, 'compress-pdf', [files[0]]);
        if (name === 'phone') await page.getByRole('button', { name: /^Options/ }).click();
        expect(await problemsOn(page), 'with files').toEqual([]);

        await start(page, 'Compress PDF');
        await download(page);
        expect(await problemsOn(page), 'when done').toEqual([]);
      });

      test('every step of the editors', async ({ page }) => {
        const file = sample('pdf/normal.pdf');
        await openEditor(page, 'organize-pdf', file);
        await page.getByRole('checkbox', { name: 'Select page 2' }).click();
        expect(await problemsOn(page), 'organize').toEqual([]);

        await openEditor(page, 'sign-pdf', file);
        await pressTool(page, 'Signature');
        await page.getByRole('tab', { name: 'Type' }).click();
        await page.getByRole('textbox', { name: 'Your name' }).fill('Meena Patil');
        expect(await problemsOn(page), 'making a signature').toEqual([]);
        await page.getByRole('button', { name: 'Use signature' }).click();
        await expect(page.getByRole('button', { name: 'Top left corner' })).toBeVisible();
        expect(await problemsOn(page), 'with a signature').toEqual([]);
        await saveFrom(page, 'Download PDF');
        expect(await problemsOn(page), 'when saved').toEqual([]);

        await openEditor(page, 'edit-image', sample('image/normal.jpg'));
        for (const tool of ['Crop', 'Rotate', 'Resize', 'Filters', 'Adjust']) {
          await pressTool(page, tool);
          await expect(page.getByRole('heading', { name: tool, exact: true })).toBeVisible();
          expect(await problemsOn(page), tool).toEqual([]);
        }
      });

      test('the menu', async ({ page }) => {
        await page.goto('/');
        const button = page.getByRole('button', { name: name === 'phone' ? 'Open menu' : 'Tools' });
        await button.click();
        await expect(page.getByRole('link', { name: 'Split PDF' }).first()).toBeVisible();
        expect(await problemsOn(page)).toEqual([]);
      });
    });
  }
}

test.describe('with the keyboard', () => {
  /** What has focus, and whether the page shows it. */
  const focused = (page: Page) =>
    page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      const { width, height, top, bottom } = element.getBoundingClientRect();
      // The search fields show it on the box around them.
      const marked = [element, element.closest('label'), element.parentElement].some((box) => {
        if (!box) return false;
        const style = getComputedStyle(box);
        return (
          (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2) ||
          style.boxShadow.includes('0px 0px 0px 1px inset')
        );
      });
      return {
        isPage: element === document.body,
        name: element.getAttribute('aria-label') ?? element.textContent?.trim() ?? '',
        shown: marked && width > 1 && height > 1 && bottom > 0 && top < innerHeight,
      };
    });

  for (const path of ['/', '/tools', '/merge-pdf', '/hi/ocr-pdf', '/blog']) {
    test(`shows where you are on ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const names: string[] = [];
      for (let presses = 0; presses < 150; presses += 1) {
        await page.keyboard.press('Tab');
        const { isPage, name, shown } = await focused(page);
        if (isPage) break;
        names.push(name);
        expect(shown, `"${name}" shows that it has focus`).toBe(true);
      }
      expect(names[0]).toBe(path.startsWith('/hi') ? 'सीधे मुख्य हिस्से पर जाएं' : 'Skip to content');
      expect(names.length).toBeGreaterThan(10);
    });
  }

  test('opens and closes the Tools menu', async ({ page }) => {
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Tools' });
    const link = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Merge PDF' });
    await expect(async () => {
      await button.press('Enter');
      await expect(link).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('keeps focus in the phone menu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Open menu' });
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(async () => {
      await button.press('Enter');
      await expect(menu).toBeVisible({ timeout: 500 });
    }).toPass();
    for (let presses = 0; presses < 40; presses += 1) {
      await page.keyboard.press('Tab');
      const outside = await page.evaluate(
        () =>
          document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
      );
      expect(outside).toBe(false);
    }
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('signs and edits a PDF', async ({ page }) => {
    await openEditor(page, 'edit-pdf', sample('pdf/normal.pdf'));
    // Only the arrow keys can move it, so it starts in the middle of the page.
    await page
      .getByRole('toolbar')
      .getByRole('button', { name: 'Text', exact: true })
      .press('Enter');
    await expect(page.getByLabel('Your text')).toBeFocused();
    await page.keyboard.type('Paid');
    const item = page.getByRole('main').getByRole('button', { name: 'Paid' }).first();
    const before = await item.boundingBox();
    await item.press('Shift+ArrowRight');
    await item.press('ArrowDown');
    await expect.poll(async () => (await item.boundingBox())?.x).toBeGreaterThan(before!.x + 10);
    await expect(item).toBeFocused();
    await item.press('Delete');
    await expect(item).toHaveCount(0);
  });

  test('reorders, removes and merges files', async ({ page }) => {
    const files = [sample('pdf/normal.pdf'), sample('pdf/scan.pdf'), sample('pdf/large.pdf')];
    await openWith(page, 'merge-pdf', files);
    const names = () =>
      page.getByRole('article').evaluateAll((all) => all.map((item) => item.ariaLabel));

    await page.getByRole('button', { name: 'Move normal.pdf', exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByText('Picked up normal.pdf, place 1 of 3.')).toBeAttached();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('normal.pdf moved to place 2 of 3.')).toBeAttached();
    await page.keyboard.press('Space');
    await expect.poll(names).toEqual(['scan.pdf', 'normal.pdf', 'large.pdf']);
    await expect(page.getByRole('button', { name: 'Move normal.pdf', exact: true })).toBeFocused();

    await page.getByRole('button', { name: 'Remove large.pdf' }).press('Enter');
    await expect.poll(names).toEqual(['scan.pdf', 'normal.pdf']);
    expect((await focused(page)).isPage, 'focus is lost after a removal').toBe(false);

    // It's off while the files are read.
    const merge = page.getByRole('button', { name: 'Merge 2 files' });
    await expect(merge).toBeEnabled();
    await merge.press('Enter');
    await expect(page.getByRole('heading', { name: 'Your PDF is ready' })).toBeFocused();
  });
});
