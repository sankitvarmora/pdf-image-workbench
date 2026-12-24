import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pollDelay, runServerJob } from './server-job';
import type { ToolProgress } from './tool-job';

// Stands in for the API. Uploads and downloads go through XMLHttpRequest, the rest through fetch.

let created: { status: number; body: Record<string, string> };
let answers: (Response | Error)[];
let calls: string[];
let form: FormData | undefined;

class FakeRequest {
  upload: { onprogress?: (event: object) => void } = {};
  status = 200;
  response = new Blob();
  onload?: () => void;
  onloadend?: () => void;
  onprogress?: (event: object) => void;
  private url = '';
  open(method: string, url: string) {
    this.url = url;
    calls.push(`${method} ${url}`);
  }
  abort() {}
  send(body?: FormData) {
    if (body) {
      form = body;
      for (const loaded of [50, 100]) {
        this.upload.onprogress?.({ lengthComputable: true, loaded, total: 100 });
      }
      this.status = created.status;
      this.response = new Blob([JSON.stringify(created.body)]);
    } else {
      this.response = new Blob([`contents of ${this.url}`]);
    }
    this.onload?.();
    this.onloadend?.();
  }
}

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.useFakeTimers();
  created = { status: 202, body: { id: 'abc', token: 'secret' } };
  answers = [];
  calls = [];
  form = undefined;
  vi.stubGlobal('XMLHttpRequest', FakeRequest);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    calls.push(`${init.method ?? 'GET'} ${url}`);
    expect(init.headers).toEqual({ Authorization: 'Bearer secret' });
    if (init.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.endsWith('/download')) return json({ url: 'https://files/result' });
    const answer = answers.shift() ?? json({ status: 'running', progress: 50 });
    if (answer instanceof Error) throw answer;
    return answer;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function run(controller = new AbortController(), showsPercent = true) {
  const progress: ToolProgress[] = [];
  const result = runServerJob(
    {
      tool: 'ocr-pdf',
      options: { language: 'hi' },
      files: [new File(['x'], 'salary.pdf')],
      showsPercent,
    },
    { signal: controller.signal, onProgress: (change) => progress.push(change) },
  ).then(
    (blob) => blob.text(),
    (error: Error) => error,
  );
  return { progress, result };
}

const base = 'http://localhost:8080/jobs';

it('uploads, waits and downloads', async () => {
  answers = [
    json({ status: 'queued', progress: 0 }),
    json({ status: 'running', progress: 40 }),
    json({ status: 'done', progress: 100 }),
  ];
  const { progress, result } = run();
  await vi.runAllTimersAsync();
  expect(await result).toBe('contents of https://files/result');
  expect(progress).toEqual([
    { step: 0, action: 'Uploading', percent: 0 },
    { percent: 50 },
    { step: 1, action: 'Waiting', percent: undefined },
    { step: 1, action: 'Waiting', percent: undefined },
    { step: 2, action: undefined, percent: 40 },
    { step: 3, action: 'Downloading', percent: undefined },
  ]);
  expect([...form!.keys()]).toEqual(['tool', 'options', 'files']);
  expect((form!.get('files') as File).name).toBe('file-1');
  expect(calls).not.toContain(`DELETE ${base}/abc`);
});

it('hides a percentage that means nothing', async () => {
  answers = [json({ status: 'running', progress: 10 }), json({ status: 'done', progress: 100 })];
  const { progress, result } = run(undefined, false);
  await vi.runAllTimersAsync();
  await result;
  expect(progress).toContainEqual({ step: 2, action: undefined, percent: undefined });
});

it('shows what the server says about a refused file or a failed job', async () => {
  created = { status: 413, body: { detail: 'File 1 is larger than 100 MB.' } };
  expect(await run().result).toMatchObject({ name: 'ToolError', message: created.body.detail });

  created = { status: 202, body: { id: 'abc', token: 'secret' } };
  answers = [json({ status: 'failed', progress: 0, error: { message: 'This file is damaged.' } })];
  expect(await run().result).toMatchObject({ name: 'ToolError', message: 'This file is damaged.' });
});

it('carries on after a lost connection or a busy server', async () => {
  answers = [
    new TypeError('Failed to fetch'),
    json({}, 429),
    json({}, 503),
    json({ status: 'done', progress: 100 }),
  ];
  const { result } = run();
  await vi.runAllTimersAsync();
  expect(await result).toContain('contents');
});

it('gives up when the server stays away', async () => {
  answers = Array.from({ length: 20 }, () => new TypeError('Failed to fetch'));
  const { result } = run();
  await vi.runAllTimersAsync();
  expect(await result).toMatchObject({ name: 'ToolError' });
});

it('explains a job that expired', async () => {
  answers = [json({}, 404)];
  expect(await run().result).toMatchObject({ message: expect.stringContaining('took too long') });
});

it('deletes the files when the person cancels', async () => {
  const controller = new AbortController();
  const { result } = run(controller);
  await vi.advanceTimersByTimeAsync(2000);
  controller.abort();
  expect(await result).toMatchObject({ name: 'AbortError' });
  expect(calls.at(-1)).toBe(`DELETE ${base}/abc`);
});

it('asks less often as time goes on', () => {
  expect(pollDelay(0)).toBeLessThan(pollDelay(20_000));
  expect(pollDelay(20_000)).toBeLessThan(pollDelay(120_000));
});
