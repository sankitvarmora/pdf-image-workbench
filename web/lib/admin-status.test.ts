import { afterEach, expect, it, vi } from 'vitest';
import { readStatus } from './admin-status';

afterEach(() => vi.unstubAllGlobals());

it('sends the key in a header, never in the address', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ running: 1 }));
  vi.stubGlobal('fetch', fetch);
  expect(await readStatus('the-key')).toEqual({ running: 1 });
  const [url, init] = fetch.mock.calls[0];
  expect(url).not.toContain('the-key');
  expect(init.headers).toEqual({ Authorization: 'Bearer the-key' });
});

it.each([
  [401, 'key is wrong'],
  [404, 'ADMIN_KEY'],
  [429, 'Wait a minute'],
  [503, 'Redis'],
  [500, '500'],
])('explains the answer %i', async (status, message) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status })));
  await expect(readStatus('key')).rejects.toThrow(message);
});

it('explains when the API is not there', async () => {
  // Also for a key that can't be in a header, which makes `fetch` throw.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  await expect(readStatus('key')).rejects.toThrow("Can't reach the API");
});
