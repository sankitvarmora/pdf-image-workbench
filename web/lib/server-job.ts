import { limits } from '../src/config/limits';
import { checksForBots, getBotToken } from './bot-check';
import { converterUrl, runDirectJob } from './direct-job';
import { ToolError, type ToolJob } from './tool-job';

// Runs a tool on our server: uploads the files, waits for the job, gets the result.
// See api/README.md for the API. The live site uses the converter in direct-job.ts instead.

/** Every server tool shows this before a file is chosen, and again beside its button. */
export const serverNotice =
  (converterUrl
    ? 'This tool uploads your file to our server. We delete it as soon as your new file is ready.'
    : 'This tool uploads your file to our server. We delete it after 1 hour.') +
  // The file itself never goes there.
  (checksForBots && !converterUrl ? ' Cloudflare checks that the upload comes from a person.' : '');

/** Pass to `ToolPage` as `steps`. `work` says what the server does, such as "Converting". */
export function serverSteps(work: string): readonly string[] {
  return ['Uploading your file', 'Waiting for our server', work, 'Getting the new file'];
}
const step = { upload: 0, wait: 1, work: 2, download: 3 };

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

const offline = "We can't reach our server. Check your connection, then try again.";
// For answers that aren't from our API, which explains its own. A proxy in front of it has limits too.
const explained: Record<number, string> = {
  413: `This upload is too large. Each file can be up to ${limits.maxFileMB} MB.`,
  429: 'Too many files came from your network in a short time. Please wait a few minutes, then try again.',
  502: 'Our server is busy or restarting. Please wait a few minutes, then try again.',
  503: 'Our server is busy or restarting. Please wait a few minutes, then try again.',
  504: 'Our server is busy or restarting. Please wait a few minutes, then try again.',
};
const broken = 'Something went wrong on our server. Try again in a few minutes.';
const expired =
  'This took too long, so your file was deleted from our server. Try again later, or with a smaller file.';

/** How many times in a row the server may not answer before we give up. */
const maxLostPolls = 8;

interface CreatedJob {
  id: string;
  token: string;
}

interface JobStatus {
  status: 'queued' | 'running' | 'done' | 'failed';
  progress: number;
  error?: { message: string };
}

interface ServerJobInput {
  /** The tool's slug, which is the same on the server. */
  tool: string;
  options?: object;
  files: readonly File[];
  /** Turn on only if the tool on the server knows how far it is. */
  showsPercent?: boolean;
}

/** Returns the contents of the result. If `signal` aborts, the server stops and deletes the files. */
export async function runServerJob(
  { tool, options = {}, files, showsPercent = false }: ServerJobInput,
  { signal, onProgress }: ToolJob,
): Promise<Blob> {
  if (converterUrl) {
    return runDirectJob({ tool, options, files, showsPercent }, { signal, onProgress });
  }
  signal.throwIfAborted();
  onProgress({ step: step.upload, action: 'Uploading', percent: 0 });
  const job = await reserve(tool, options, files, signal);

  const cancel = () => deleteJob(job);
  // Closing the tab doesn't abort the signal. `persisted` means the page may come back.
  const leave = (event: PageTransitionEvent) => {
    if (!event.persisted) cancel();
  };
  signal.addEventListener('abort', cancel, { once: true });
  globalThis.addEventListener?.('pagehide', leave);
  try {
    const form = new FormData();
    // Without its real name, which the server has no use for.
    files.forEach((file, index) => form.append('files', file, `file-${index + 1}`));
    const uploaded = await send({
      method: 'POST',
      url: `${apiUrl}/jobs/${job.id}/files`,
      token: job.token,
      body: form,
      signal,
      onUpload: (percent) =>
        onProgress(
          percent < 100 ? { percent } : { step: step.wait, action: 'Waiting', percent: undefined },
        ),
    });
    if (uploaded.status !== 202) {
      throw await problemOf(new Response(uploaded.body, { status: uploaded.status }));
    }

    await waitUntilDone(job, signal, ({ status, progress }) =>
      onProgress(
        status === 'queued'
          ? { step: step.wait, action: 'Waiting', percent: undefined }
          : {
              step: step.work,
              action: undefined,
              percent: showsPercent && status === 'running' ? progress : undefined,
            },
      ),
    );

    onProgress({ step: step.download, action: 'Downloading', percent: undefined });
    const link = await call(job, '/download', signal);
    if (!link.ok) throw await problemOf(link);
    const { url } = (await link.json()) as { url: string };
    const result = await send({
      method: 'GET',
      url,
      signal,
      onDownload: (percent) => onProgress({ percent }),
    });
    if (result.status !== 200) throw new ToolError(broken);
    return result.body;
  } finally {
    signal.removeEventListener('abort', cancel);
    globalThis.removeEventListener?.('pagehide', leave);
  }
}

/** Asks for a place first, so a limit shows before anything is uploaded. */
async function reserve(
  tool: string,
  options: object,
  files: readonly File[],
  signal: AbortSignal,
): Promise<CreatedJob> {
  const botToken = await getBotToken(signal);
  const body = JSON.stringify({ tool, options, files: files.map((file) => file.size), botToken });
  let response: Response;
  try {
    // Not stopped by `signal`: the server could then keep a place that nobody can give back.
    response = await fetch(`${apiUrl}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
  } catch {
    signal.throwIfAborted();
    throw new ToolError(offline);
  }
  if (!response.ok) throw await problemOf(response);
  const job = (await response.json()) as CreatedJob;
  if (signal.aborted) {
    deleteJob(job);
    signal.throwIfAborted();
  }
  return job;
}

/** Asks for the status until the job is done. Throws when it fails. */
async function waitUntilDone(
  job: CreatedJob,
  signal: AbortSignal,
  onStatus: (status: JobStatus) => void,
) {
  const start = Date.now();
  let lost = 0;
  for (;;) {
    let wait = pollDelay(Date.now() - start);
    try {
      const response = await call(job, '', signal);
      if (response.status === 404) throw new ToolError(expired);
      if (response.ok) {
        lost = 0;
        const status = (await response.json()) as JobStatus;
        if (status.status === 'done') return;
        // A quick failure can be the first answer. The page then says what stopped.
        onStatus(status);
        if (status.status === 'failed') throw new ToolError(status.error?.message ?? broken);
      } else {
        // Too many requests, or a server that restarts. The job itself goes on.
        lost += 1;
        wait = Math.max(wait, Number(response.headers.get('Retry-After')) * 1000 || 0);
      }
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof ToolError) throw error;
      // Phones often lose their connection for a moment.
      lost += 1;
    }
    if (lost >= maxLostPolls) throw new ToolError(offline);
    await sleep(wait + lost * 1000, signal);
  }
}

/** Often at first, because most jobs take seconds. Less often for long ones. */
export function pollDelay(elapsed: number): number {
  if (elapsed < 10_000) return 700;
  return elapsed < 60_000 ? 2000 : 5000;
}

function call({ id, token }: CreatedJob, path: string, signal: AbortSignal): Promise<Response> {
  return fetch(`${apiUrl}/jobs/${id}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}

function deleteJob({ id, token }: CreatedJob) {
  // If this gets lost, the server still deletes the files after an hour.
  fetch(`${apiUrl}/jobs/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    keepalive: true,
  }).catch(() => {});
}

/** The API explains its errors in `detail`, in words for the person. */
async function problemOf(response: Response): Promise<ToolError> {
  try {
    const { detail } = (await response.json()) as { detail?: unknown };
    if (typeof detail === 'string') return new ToolError(detail);
  } catch {
    // Not from our API, such as an error page of a proxy.
  }
  return new ToolError(explained[response.status] ?? broken);
}

/** XMLHttpRequest, because `fetch` can't tell how much of an upload is done. */
function send({
  method,
  url,
  token,
  body,
  signal,
  onUpload,
  onDownload,
}: {
  method: string;
  url: string;
  token?: string;
  body?: FormData;
  signal: AbortSignal;
  onUpload?: (percent: number) => void;
  onDownload?: (percent: number) => void;
}): Promise<{ status: number; body: Blob }> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const abort = () => {
      request.abort();
      reject(signal.reason);
    };
    const report = (callback: (percent: number) => void) => (event: ProgressEvent) => {
      if (event.lengthComputable && event.total > 0) callback((event.loaded / event.total) * 100);
    };
    request.open(method, url);
    if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
    request.responseType = 'blob';
    if (onUpload) request.upload.onprogress = report(onUpload);
    if (onDownload) request.onprogress = report(onDownload);
    request.onload = () => resolve({ status: request.status, body: request.response as Blob });
    request.onerror = () => reject(new ToolError(offline));
    request.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    request.send(body);
  });
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}
