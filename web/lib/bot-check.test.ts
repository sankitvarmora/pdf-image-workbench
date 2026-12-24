import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Stands in for Cloudflare's script and for the document.

let scripts: { src?: string; onload?: () => void; onerror?: () => void }[];
let render: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  scripts = [];
  render = vi.fn((_: unknown, options: { callback: (token: string) => void }) => {
    options.callback('token');
    return 'widget';
  });
  remove = vi.fn();
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site-key');
  vi.stubGlobal('document', {
    createElement: () => ({ remove() {} }),
    head: { append: (script: (typeof scripts)[number]) => scripts.push(script) },
    body: { append() {} },
  });
  vi.stubGlobal('turnstile', { render, remove });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('loads nothing without a key', async () => {
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', '');
  const { getBotToken } = await import('./bot-check');
  expect(await getBotToken(new AbortController().signal)).toBeUndefined();
  expect(scripts).toEqual([]);
});

it('loads the script once and gets a new token each time', async () => {
  const { getBotToken } = await import('./bot-check');
  const signal = new AbortController().signal;
  const first = getBotToken(signal);
  scripts[0].onload?.();
  expect(await first).toBe('token');
  expect(await getBotToken(signal)).toBe('token');
  expect(scripts).toHaveLength(1);
  expect(render).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(2);
});

it('explains a blocked script, and tries again the next time', async () => {
  const { getBotToken } = await import('./bot-check');
  const signal = new AbortController().signal;
  const first = getBotToken(signal);
  scripts[0].onerror?.();
  await expect(first).rejects.toThrow('ad blocker');
  const second = getBotToken(signal);
  scripts[1].onload?.();
  expect(await second).toBe('token');
});

it('explains a check that fails or never answers', async () => {
  const { getBotToken } = await import('./bot-check');
  const signal = new AbortController().signal;
  render.mockImplementation((_: unknown, options: { 'error-callback': () => boolean }) => {
    options['error-callback']();
    return 'widget';
  });
  const failing = getBotToken(signal);
  scripts[0].onload?.();
  await expect(failing).rejects.toThrow('from a person');

  render.mockImplementation(() => 'widget');
  const silent = expect(getBotToken(signal)).rejects.toThrow('from a person');
  await vi.advanceTimersByTimeAsync(20_000);
  await silent;
});

it('stops when the person cancels', async () => {
  const { getBotToken } = await import('./bot-check');
  const controller = new AbortController();
  const token = getBotToken(controller.signal);
  controller.abort();
  await expect(token).rejects.toMatchObject({ name: 'AbortError' });
});
