import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { pollDelay, runServerJob } from './server-job';
import type { ToolProgress } from './tool-job';

// Stands in for the API. Uploads and downloads go through XMLHttpRequest, the rest through fetch.

const base = 'http://localhost:8080/jobs';
const bearer = ['Authorization', 'Bearer secret'];

let created: Response | Error;
let uploaded: { status: number; body: string };
let request: unknown;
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
  setRequestHeader(name: string, value: string) {
    if (this.url.startsWith(base)) expect([name, value]).toEqual(bearer);
  }
  abort() {}
  send(body?: FormData) {
    if (body) {
      form = body;
      for (const loaded of [50, 100]) {
        this.upload.onprogress?.({ lengthComputable: true, loaded, total: 100 });
      }
      this.status = uploaded.status;
      this.response = new Blob([uploaded.body]);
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
  created = json({ id: 'abc', token: 'secret' }, 201);
  uploaded = { status: 202, body: '{}' };
  answers = [];
  calls = [];
  form = undefined;
  vi.stubGlobal('XMLHttpRequest', FakeRequest);
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    calls.push(`${init.method ?? 'GET'} ${url}`);
    if (init.method === 'POST') {
      request = JSON.parse(init.body as string);
      if (created instanceof Error) throw created;
      return created;
    }
    expect(init.headers).toEqual(Object.fromEntries([bearer]));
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
  // Only the size of the file goes first, never its name.
  expect(request).toEqual({ tool: 'ocr-pdf', options: { language: 'hi' }, files: [1] });
  expect(calls.slice(0, 2)).toEqual([`POST ${base}`, `POST ${base}/abc/files`]);
  expect([...form!.keys()]).toEqual(['files']);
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

it('uploads nothing when the server refuses the job', async () => {
  created = json({ detail: 'Please wait a few minutes.' }, 429);
  expect(await run().result).toMatchObject({
    name: 'ToolError',
    message: 'Please wait a few minutes.',
  });
  created = new TypeError('Failed to fetch');
  expect(await run().result).toMatchObject({ message: expect.stringContaining('connection') });
  expect(form).toBeUndefined();
  expect(calls).toEqual([`POST ${base}`, `POST ${base}`]);
});

it.each([
  [413, 'too large'],
  [429, 'wait a few minutes'],
  [503, 'wait a few minutes'],
  [500, 'Something went wrong'],
])('explains a %i that comes from a proxy', async (status, message) => {
  created = new Response('<html>', { status });
  expect(await run().result).toMatchObject({
    name: 'ToolError',
    message: expect.stringContaining(message),
  });
});

it('gives the place back when the person cancels before the upload', async () => {
  const controller = new AbortController();
  const { result } = run(controller);
  controller.abort();
  expect(await result).toMatchObject({ name: 'AbortError' });
  expect(form).toBeUndefined();
  if (calls.length > 0) expect(calls.at(-1)).toBe(`DELETE ${base}/abc`);
});

it('shows what the server says about a refused file or a failed job', async () => {
  uploaded = { status: 415, body: JSON.stringify({ detail: "File 1 isn't a PDF file." }) };
  expect(await run().result).toMatchObject({
    name: 'ToolError',
    message: "File 1 isn't a PDF file.",
  });

  created = json({ id: 'abc', token: 'secret' }, 201);
  uploaded = { status: 202, body: '{}' };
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
