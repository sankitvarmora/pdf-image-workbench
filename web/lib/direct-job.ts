import { ToolError, type ToolJob } from './tool-job';

// Runs a tool on the converter of the live site (api/internal/direct): one WebSocket takes the
// files there and brings the result back. Nothing is kept on the server after it closes.

/** Where the converter is, as an address or a path on this site. Empty where the job API is used. */
export const converterUrl = process.env.NEXT_PUBLIC_CONVERTER_URL ?? '';

/** The server takes up to 1 MB at a time. */
const pieceBytes = 512 * 1024;
/** More than this in the browser's own queue only uses memory. */
const maxWaitingBytes = 4 * 1024 * 1024;

const offline = "We can't reach our server. Check your connection, then try again.";
const lost = 'The connection to our server was lost. Check your connection, then try again.';

/** The steps of `serverSteps` in server-job.ts. */
const step = { upload: 0, wait: 1, work: 2, download: 3 };

interface Answer {
  status: 'ready' | 'queued' | 'running' | 'done' | 'failed';
  progress?: number;
  bytes?: number;
  detail?: string;
}

interface DirectJob {
  tool: string;
  options: object;
  files: readonly File[];
  showsPercent: boolean;
}

export function runDirectJob(
  { tool, options, files, showsPercent }: DirectJob,
  { signal, onProgress }: ToolJob,
): Promise<Blob> {
  signal.throwIfAborted();
  onProgress({ step: step.upload, action: 'Uploading', percent: undefined });
  const address = new URL(`${converterUrl}/run`, location.href);
  address.protocol = address.protocol.replace('http', 'ws');

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(address);
    socket.binaryType = 'blob';
    let opened = false;
    /** The server has said something since the upload began. */
    let answered = false;
    let expected: number | undefined;
    let received = 0;
    const pieces: Blob[] = [];

    // Closing the socket is what stops the server, and makes it delete the files.
    const end = () => {
      signal.removeEventListener('abort', stop);
      socket.onmessage = socket.onclose = null;
      socket.close();
    };
    const fail = (reason: unknown) => {
      end();
      reject(reason);
    };
    const stop = () => fail(signal.reason);
    signal.addEventListener('abort', stop, { once: true });

    const waitForServer = () =>
      onProgress({ step: step.wait, action: 'Waiting', percent: undefined });

    const hear = (answer: Answer) => {
      switch (answer.status) {
        case 'ready':
          // The server may answer, or refuse the file, before we notice that all of it was sent.
          upload(socket, files, (percent) => {
            if (!answered) onProgress({ percent });
          })
            .then((sent) => {
              if (sent && !answered) waitForServer();
            })
            .catch(fail);
          break;
        case 'queued':
          waitForServer();
          break;
        case 'running':
          onProgress({
            step: step.work,
            action: undefined,
            percent: showsPercent ? (answer.progress ?? 0) : undefined,
          });
          break;
        case 'done':
          expected = answer.bytes ?? 0;
          onProgress({ step: step.download, action: 'Downloading', percent: 0 });
          break;
        case 'failed':
          fail(new ToolError(answer.detail ?? lost));
      }
    };

    socket.onopen = () => {
      opened = true;
      socket.send(JSON.stringify({ tool, options, files: files.map((file) => file.size) }));
    };
    socket.onmessage = ({ data }: MessageEvent<string | Blob>) => {
      if (typeof data === 'string') {
        const answer = JSON.parse(data) as Answer;
        answered = answer.status !== 'ready';
        hear(answer);
        return;
      }
      pieces.push(data);
      received += data.size;
      if (expected === undefined) return;
      onProgress({ percent: (received / expected) * 100 });
      if (received >= expected) {
        end();
        resolve(new Blob(pieces));
      }
    };
    // A browser says nothing about why a connection failed.
    socket.onclose = () => fail(new ToolError(opened ? lost : offline));
  });
}

/** Sends every file, in pieces. Returns false if the connection closed before the end. */
async function upload(
  socket: WebSocket,
  files: readonly File[],
  onPercent: (percent: number) => void,
): Promise<boolean> {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  let sent = 0;
  const report = () => onPercent(((sent - socket.bufferedAmount) / total) * 100);
  const drainTo = async (bytes: number) => {
    while (socket.bufferedAmount > bytes && socket.readyState === WebSocket.OPEN) {
      await new Promise((done) => setTimeout(done, 50));
      report();
    }
  };
  for (const file of files) {
    for (let start = 0; start < file.size; start += pieceBytes) {
      const piece = await file.slice(start, start + pieceBytes).arrayBuffer();
      await drainTo(maxWaitingBytes);
      if (socket.readyState !== WebSocket.OPEN) return false;
      socket.send(piece);
      sent += piece.byteLength;
    }
  }
  await drainTo(0);
  return socket.readyState === WebSocket.OPEN;
}
