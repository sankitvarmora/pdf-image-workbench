import type { Worker as Reader } from 'tesseract.js';
import { version } from 'tesseract.js/package.json';
import { workersAtOnce } from '@/lib/device';
import { ToolError, type ToolJob } from '@/lib/tool-job';

// Reads the words in pictures with Tesseract, on this device. Its programs and languages are
// files of our own, put in public/ by scripts/copy-engines.mjs. Runs on the page, because
// Tesseract starts workers of its own.

/** The languages of the text, for the options. */
export const ocrLanguages = [
  { value: 'en+hi', label: 'English and Hindi' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'Hindi' },
];

// English comes first: the other way round, Tesseract reads more English wrong.
const codes: Record<string, string> = { en: 'eng', hi: 'hin', 'en+hi': 'eng+hin' };

/** How sharp the pictures should be: it reads best at 300 pixels in an inch. */
export const ocrDpi = 300;

/** iPhones can't draw more in one picture. */
export const maxOcrPixels = 16_000_000;

export interface ReadPage {
  text: string;
  /** A PDF of the size of the picture, with only the words, which nobody can see. */
  layer?: Blob;
}

interface ReadInput {
  language: string;
  /** Turn on to get `layer` too. */
  layers: boolean;
  /** Names for the steps of the tool: loading the reader, and reading. */
  steps: { load: number; read: number };
  /** The last percent of the tool that reading fills. */
  upTo: number;
}

/**
 * Reads pictures, several at a time. `draw` puts one of them on the canvas. Returns their texts
 * in the same order.
 */
export async function readWords(
  count: number,
  draw: (index: number, canvas: HTMLCanvasElement) => Promise<void>,
  { language, layers, steps, upTo }: ReadInput,
  { signal, onProgress }: ToolJob,
): Promise<ReadPage[]> {
  if (count === 0) return [];
  onProgress({ step: steps.load, action: 'Getting ready', percent: undefined });
  const readers: Reader[] = [];
  const parts = new Array<number>(count).fill(0);
  const results = new Array<ReadPage>(count);
  let next = 0;
  let isReading = false;

  const report = () => {
    if (!isReading) return;
    const done = parts.reduce((sum, part) => sum + part, 0);
    onProgress({ percent: (done / count) * upTo });
  };

  const work = async () => {
    let current = 0;
    const reader = await startReader(language, (part) => {
      parts[current] = part;
      report();
    });
    readers.push(reader);
    signal.throwIfAborted();
    if (!isReading) {
      isReading = true;
      onProgress({ step: steps.read, action: undefined, percent: 0 });
    }
    const canvas = document.createElement('canvas');
    try {
      while (next < count) {
        signal.throwIfAborted();
        current = next++;
        await draw(current, canvas);
        const picture = await toJpeg(canvas);
        signal.throwIfAborted();
        const { data } = await reader.recognize(picture, layers ? { pdfTextOnly: true } : {}, {
          text: true,
          pdf: layers,
        });
        results[current] = {
          text: data.text.trim(),
          layer: data.pdf ? new Blob([Uint8Array.from(data.pdf)]) : undefined,
        };
        parts[current] = 1;
        report();
      }
    } finally {
      canvas.width = 0;
    }
  };

  let stop = () => {};
  const stopped = new Promise<never>((_, reject) => {
    stop = () => reject(signal.reason);
  });
  signal.addEventListener('abort', stop, { once: true });
  try {
    await Promise.race([
      Promise.all(Array.from({ length: Math.min(count, workersAtOnce()) }, work)),
      stopped,
    ]);
    return results;
  } finally {
    signal.removeEventListener('abort', stop);
    // After an error or a cancel, one can still be loading. `signal` or `next` stops it.
    next = count;
    for (const reader of readers) void reader.terminate();
  }
}

async function startReader(language: string, onPart: (part: number) => void): Promise<Reader> {
  const { createWorker, OEM } = await import('tesseract.js');
  // Not from NEXT_PUBLIC_ASSETS_URL: browsers start a worker only from the site itself.
  const files = `${location.origin}/tesseract/${version}`;
  try {
    const reader = await createWorker(codes[language] ?? codes['en+hi'], OEM.LSTM_ONLY, {
      workerPath: `${files}/worker.min.js`,
      workerBlobURL: false,
      corePath: `${files}/core`,
      langPath: `${files}/languages`,
      // Otherwise it keeps the languages in IndexedDB. The browser keeps the files anyway.
      cacheMethod: 'none',
      logger: ({ status, progress }) => {
        if (status === 'recognizing text') onPart(progress);
      },
      // The promise fails too, so there's nothing to do here.
      errorHandler: () => {},
    });
    await reader.setParameters({ user_defined_dpi: String(ocrDpi) });
    return reader;
  } catch {
    throw new ToolError(
      'The part that reads text couldn’t be loaded. Check your connection, then try again.',
    );
  }
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.95));
  if (!blob) {
    throw new ToolError('A page is too large for this device. Try again on a computer.');
  }
  return blob;
}
