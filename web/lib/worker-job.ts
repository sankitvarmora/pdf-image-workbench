import { ToolError, type ToolJob, type ToolProgress } from '@/lib/tool-job';

// Runs a tool's work in a Web Worker, so the page never freezes. The page calls `runWorker`,
// and the worker file calls `handleJob`.

type Message<Output> =
  | { type: 'progress'; progress: ToolProgress }
  | { type: 'done'; output: Output }
  /** `message` is set only for a ToolError, because it is shown as it is. */
  | { type: 'error'; message?: string };

/**
 * Sends the input to a new worker and waits for the result. Create the worker in the call,
 * so Next.js can find its file:
 * `runWorker(new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' }), …)`.
 */
export function runWorker<Input, Output>(
  worker: Worker,
  input: Input,
  { signal, onProgress }: ToolJob,
): Promise<Output> {
  return new Promise<Output>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) return abort();
    signal.addEventListener('abort', abort, { once: true });

    worker.onmessage = ({ data }: MessageEvent<Message<Output>>) => {
      if (data.type === 'progress') onProgress(data.progress);
      else if (data.type === 'done') resolve(data.output);
      else reject(data.message === undefined ? new Error('Failed') : new ToolError(data.message));
    };
    worker.onerror = () => reject(new Error('The worker stopped'));
    worker.onmessageerror = () => reject(new Error('The worker sent something unreadable'));
    worker.postMessage(input);
  }).finally(() => worker.terminate());
}

/** Answers `runWorker`. Call it once, at the top level of a worker file. */
export function handleJob<Input, Output>(
  work: (input: Input, onProgress: ToolJob['onProgress']) => Promise<Output>,
  /** Large buffers in the result, which are moved instead of copied. */
  transfer: (output: Output) => Transferable[] = () => [],
) {
  const send = (message: Message<Output>, moved: Transferable[] = []) =>
    self.postMessage(message, { transfer: moved });

  self.onmessage = async ({ data }: MessageEvent<Input>) => {
    try {
      const output = await work(data, (progress) => send({ type: 'progress', progress }));
      send({ type: 'done', output }, transfer(output));
    } catch (error) {
      send({ type: 'error', message: error instanceof ToolError ? error.message : undefined });
    }
  };
}
