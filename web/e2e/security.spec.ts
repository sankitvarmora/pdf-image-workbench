import { expect, test } from '@playwright/test';

// These look for refusals, which `test` of ./tool would take for mistakes.
test('the browser refuses to send a file to an address that is not ours', async ({ page }) => {
  let sent = 0;
  await page.route('https://elsewhere.example/**', (route) => {
    sent += 1;
    return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  const response = await page.goto('/merge-pdf');
  expect(response?.headers()['x-frame-options']).toBe('DENY');

  const answers = await page.evaluate(async () => {
    const refused = () => 'refused';
    const url = 'https://elsewhere.example/';
    const script = (src: string) =>
      new Promise<string>((resolve) => {
        const element = document.createElement('script');
        element.src = src;
        element.onload = () => resolve('loaded');
        element.onerror = () => resolve('refused');
        document.head.append(element);
      });
    return {
      fetch: await fetch(url, { method: 'POST', body: 'x' }).then(() => 'sent', refused),
      script: await script(url),
      eval: await Promise.resolve()
        .then(() => new Function('return "ran"')() as string)
        .catch(refused),
    };
  });
  expect(answers).toEqual({ fetch: 'refused', script: 'refused', eval: 'refused' });
  expect(sent).toBe(0);
});

test('other websites cannot show our pages in a frame', async ({ page }) => {
  await page.route('https://elsewhere.example/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<iframe src="http://localhost:3000/merge-pdf"></iframe>',
    }),
  );
  await page.goto('https://elsewhere.example/');
  // Chrome shows its own error page in place of ours.
  await expect.poll(() => page.frames()[1]?.url()).toMatch(/^chrome-error:/);
});
