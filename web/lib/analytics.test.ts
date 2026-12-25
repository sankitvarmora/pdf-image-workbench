import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTool } from './tools';

const merge = getTool('merge-pdf');
const compress = getTool('compress-pdf');
const fetchMock = vi.fn<typeof fetch>();

async function load(url = 'https://stats.example/', id = 'site-id') {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_UMAMI_URL', url);
  vi.stubEnv('NEXT_PUBLIC_UMAMI_WEBSITE_ID', id);
  return import('./analytics');
}
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(String(init?.body)).payload);

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response());
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('analytics', () => {
  it('sends nothing until it is set up', async () => {
    const { countRun, countNextTool, countsUse } = await load('', '');
    countRun(merge, []).finished();
    countNextTool(merge, compress);
    expect(countsUse).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the tool, a size range and a time range, and nothing else', async () => {
    vi.useFakeTimers();
    const { countRun } = await load();
    const file = new File(['x'.repeat(3000)], 'Aadhaar Priya Sharma.pdf');
    const run = countRun(merge, [file, { size: 2 * 1024 * 1024 }]);
    vi.advanceTimersByTime(4200);
    run.finished();

    const always = {
      website: 'site-id',
      ip: '0.0.0.0',
      userAgent: 'Papertuck/1.0 (anonymous event)',
    };
    expect(sent()).toEqual([
      { ...always, name: 'Tool started', data: { tool: 'merge-pdf', size: '1 to 5 MB' } },
      {
        ...always,
        name: 'Tool finished',
        data: { tool: 'merge-pdf', size: '1 to 5 MB', time: '3 to 10 s' },
      },
    ]);
    expect(JSON.stringify(fetchMock.mock.calls)).not.toMatch(/Aadhaar|Priya/);
  });

  it('sends no cookies and no page address', async () => {
    const { countNextTool } = await load();
    countNextTool(merge, compress);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://stats.example/api/send');
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(sent()[0].data).toEqual({
      from: 'merge-pdf',
      to: 'compress-pdf',
      tools: 'merge-pdf > compress-pdf',
    });
  });

  it('says only if a failure was explained', async () => {
    const { countRun } = await load();
    countRun(merge, []).failed(true);
    countRun(merge, []).failed(false);
    countRun(merge, []).canceled();
    const ends = sent().filter(({ name }) => name !== 'Tool started');
    expect(ends.map(({ name, data }) => [name, data.cause])).toEqual([
      ['Tool failed', 'Explained'],
      ['Tool failed', 'Unexpected'],
      ['Tool canceled', undefined],
    ]);
  });

  it.each([
    [0, 'Under 100 KB'],
    [100 * 1024, '100 KB to 1 MB'],
    [100 * 1024 * 1024, 'Over 100 MB'],
    [5e9, 'Over 100 MB'],
  ])('puts %i bytes in "%s"', async (size, range) => {
    const { countRun } = await load();
    countRun(merge, [{ size }]);
    expect(sent()[0].data.size).toBe(range);
  });

  it('never gets in the way of a tool', async () => {
    fetchMock.mockRejectedValue(new TypeError('Blocked'));
    const { countRun } = await load();
    expect(() => countRun(merge, []).finished()).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve));
  });
});
