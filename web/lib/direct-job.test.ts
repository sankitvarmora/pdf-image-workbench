import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runDirectJob } from './direct-job';
import type { ToolProgress } from './tool-job';

// Stands in for the converter. `answer` is what it does with each message.

const sockets: FakeSocket[] = [];
let socket: FakeSocket;
let answer: (message: string | ArrayBuffer) => void;

class FakeSocket {
  static readonly OPEN = 1;
  readyState = 1;
  bufferedAmount = 0;
  sent: (string | ArrayBuffer)[] = [];
  onopen?: () => void;
  onmessage?: ((event: { data: string | Blob }) => void) | null;
  onclose?: (() => void) | null;
  constructor(public address: URL) {
    sockets.unshift(this);
    socket = sockets[0];
    setTimeout(() => this.onopen?.());
  }
  send(message: string | ArrayBuffer) {
    this.sent.push(message);
    setTimeout(() => answer(message));
  }
  say(data: object | Blob) {
    this.onmessage?.({ data: data instanceof Blob ? data : JSON.stringify(data) });
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

beforeEach(() => {
  vi.stubGlobal('WebSocket', FakeSocket);
  vi.stubGlobal('location', { href: 'https://example.com/word-to-pdf' });
});
afterEach(() => vi.unstubAllGlobals());

function run(signal = new AbortController().signal, size = 1_200_000) {
  const progress: ToolProgress[] = [];
  const file = new File([new Uint8Array(size)], 'salary.docx');
  const result = runDirectJob(
    { tool: 'word-to-pdf', options: { a: 1 }, files: [file], showsPercent: false },
    { signal, onProgress: (change) => progress.push(change) },
  ).then(
    (blob) => blob.text(),
    (error: Error) => error,
  );
  return { progress, result };
}

it('sends the file in pieces and gets the result', async () => {
  let received = 0;
  answer = (message) => {
    if (typeof message === 'string') return socket.say({ status: 'ready' });
    received += message.byteLength;
    if (received < 1_200_000) return;
    socket.say({ status: 'queued' });
    socket.say({ status: 'running' });
    socket.say({ status: 'done', bytes: 4 });
    socket.say(new Blob(['ne']));
    socket.say(new Blob(['w!']));
  };
  const { progress, result } = run();
  expect(await result).toBe('new!');
  expect(socket.address.href).toBe('wss://example.com/run');
  // Only the size of the file, never its name.
  expect(JSON.parse(socket.sent[0] as string)).toEqual({
    tool: 'word-to-pdf',
    options: { a: 1 },
    files: [1_200_000],
  });
  expect(socket.sent).toHaveLength(4);
  expect(socket.readyState).toBe(3);
  expect(
    [...new Set(progress.map(({ step }) => step))].filter((step) => step !== undefined),
  ).toEqual([0, 1, 2, 3]);
  expect(progress.at(-1)).toEqual({ percent: 100 });
});

it('says nothing more about the upload after the server refused the file', async () => {
  answer = (message) => {
    if (typeof message === 'string') return socket.say({ status: 'ready' });
    socket.bufferedAmount = 0;
    socket.say({ status: 'failed', detail: 'This file has a password.' });
  };
  const { progress, result } = run(undefined, 10);
  // As on a real connection, the last piece is still on its way when we first look.
  socket.bufferedAmount = 10;
  await result;
  const count = progress.length;
  await new Promise((done) => setTimeout(done, 80));
  expect(progress).toHaveLength(count);
});

it('shows what the server says about a file it refuses', async () => {
  answer = () => socket.say({ status: 'failed', detail: 'This file has a password.' });
  expect(await run().result).toMatchObject({
    name: 'ToolError',
    message: 'This file has a password.',
  });
});

it('explains a connection that fails or gets lost', async () => {
  answer = () => socket.close();
  expect(await run().result).toMatchObject({ message: expect.stringContaining('was lost') });
  const { result } = run();
  socket.onopen = undefined;
  socket.close();
  expect(await result).toMatchObject({ message: expect.stringContaining("can't reach") });
});

it('closes the connection when the person cancels', async () => {
  const controller = new AbortController();
  answer = () => controller.abort();
  expect(await run(controller.signal).result).toMatchObject({ name: 'AbortError' });
  expect(socket.readyState).toBe(3);
});
