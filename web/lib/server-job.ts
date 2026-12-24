import { ToolError, type ToolJob } from './tool-job';

// Runs a tool on our server: uploads the files, waits for the job, gets the result.
// See api/README.md for the API.

/** Every server tool shows this before a file is chosen, and again beside its button. */
export const serverNotice = 'This tool uploads your file to our server. We delete it after 1 hour.';

/** Pass to `ToolPage` as `steps`. `work` says what the server does, such as "Converting". */
export function serverSteps(work: string): readonly string[] {
  return ['Uploading your file', 'Waiting for our server', work, 'Getting the new file'];
}
const step = { upload: 0, wait: 1, work: 2, download: 3 };

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

const offline = "We can't reach our server. Check your connection, then try again.";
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
  signal.throwIfAborted();
  // The server reads the fields in this order.
  const form = new FormData();
  form.append('tool', tool);
  form.append('options', JSON.stringify(options));
  // Without its real name, which the server has no use for.
  files.forEach((file, index) => form.append('files', file, `file-${index + 1}`));

  onProgress({ step: step.upload, action: 'Uploading', percent: 0 });
  const uploaded = await send({
    method: 'POST',
    url: `${apiUrl}/jobs`,
    body: form,
    signal,
    onUpload: (percent) =>
      onProgress(
        percent < 100 ? { percent } : { step: step.wait, action: 'Waiting', percent: undefined },
      ),
  });
  const job = await readJson<CreatedJob>(uploaded);

  const cancel = () => deleteJob(job);
  // Closing the tab doesn't abort the signal. `persisted` means the page may come back.
  const leave = (event: PageTransitionEvent) => {
    if (!event.persisted) cancel();
  };
  signal.addEventListener('abort', cancel, { once: true });
  globalThis.addEventListener?.('pagehide', leave);
  try {
    if (signal.aborted) cancel();
    signal.throwIfAborted();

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

async function readJson<Body>({ status, body }: { status: number; body: Blob }): Promise<Body> {
  if (status >= 200 && status < 300) return JSON.parse(await body.text()) as Body;
  throw await problemOf(new Response(body, { status }));
}

/** The API explains its errors in `detail`, in words for the person. */
async function problemOf(response: Response): Promise<ToolError> {
  try {
    const { detail } = (await response.json()) as { detail?: unknown };
    if (typeof detail === 'string') return new ToolError(detail);
  } catch {
    // Not from our API, such as an error page of a proxy.
  }
  return new ToolError(broken);
}

/** XMLHttpRequest, because `fetch` can't tell how much of an upload is done. */
function send({
  method,
  url,
  body,
  signal,
  onUpload,
  onDownload,
}: {
  method: string;
  url: string;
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
