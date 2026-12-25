import type { FileInfo } from '@/components/tool-page/tool-page';
import { ToolError } from '@/lib/tool-job';
import { limits } from '@/src/config/limits';

// PDF.js, loaded when the first PDF is added. The legacy build also runs in older browsers.
type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
export type PdfDocument = Awaited<ReturnType<PdfJs['getDocument']>['promise']>;

/** Twice the size on the page, so it's sharp on phones. */
const preview = { width: 400, height: 300, timeout: 10_000 };

/** The address of our CDN. Without one, the site serves the files itself. */
const cdn = process.env.NEXT_PUBLIC_ASSETS_URL ?? '';

let engine: Promise<{ pdfjs: PdfJs; worker: InstanceType<PdfJs['PDFWorker']>; assets: string }>;
let queue: Promise<unknown> = Promise.resolve();

function loadEngine() {
  engine ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((pdfjs) => {
    // Put there by scripts/copy-engines.mjs.
    const assets = `${cdn}/pdfjs/${pdfjs.version}/`;
    pdfjs.GlobalWorkerOptions.workerSrc = `${assets}pdf.worker.min.mjs`;
    // Draws in a worker too, where the browser can. It frees its memory after each file.
    pdfjs.GlobalWorkerOptions.rendererSrc = `${assets}pdf.renderer.min.mjs`;
    return {
      pdfjs,
      worker: new pdfjs.PDFWorker({ verbosity: pdfjs.VerbosityLevel.ERRORS }),
      assets,
    };
  });
  return engine;
}

/**
 * Reads the page count and draws the first page, for a tool's `readFile`. Throws a
 * ToolError when the file has a password, and another error when it's damaged.
 */
export function readPdf(file: File): Promise<FileInfo> {
  // One at a time, because twenty at once would fill a phone's memory.
  const result = queue.then(() => withPdf(file, readDocument));
  queue = result.catch(() => {});
  return result;
}

/**
 * Opens a PDF with PDF.js for as long as `work` takes, to draw or read its pages. Throws the
 * same errors as `readPdf`.
 */
export async function withPdf<Result>(
  file: File,
  work: (document: PdfDocument) => Promise<Result>,
): Promise<Result> {
  const { pdfjs, worker, assets } = await loadEngine();
  const range = new pdfjs.PDFDataRangeTransport(file.size, null);
  const task = pdfjs.getDocument({
    range,
    worker,
    // Reads only the parts it needs, so a large file isn't loaded whole.
    disableAutoFetch: true,
    disableStream: true,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
    cMapUrl: `${assets}cmaps/`,
    standardFontDataUrl: `${assets}standard_fonts/`,
    wasmUrl: `${assets}wasm/`,
    iccUrl: `${assets}iccs/`,
  });
  const unreadable = new Promise<never>((_, reject) => {
    range.requestDataRange = (begin, end) => {
      file
        .slice(begin, end)
        .arrayBuffer()
        .then((buffer) => range.onDataRange(begin, new Uint8Array(buffer)), reject);
    };
  });
  unreadable.catch(() => {});

  try {
    return await Promise.race([task.promise.then(work), unreadable]);
  } catch (error) {
    if (error instanceof pdfjs.PasswordException) throw hasPassword();
    throw error;
  } finally {
    await task.destroy();
  }
}

/** Keeps a PDF open until `close`, for a page that draws its pages one after another. */
export function keepPdf(file: File): { document: Promise<PdfDocument>; close: () => void } {
  let close = () => {};
  const closed = new Promise<void>((resolve) => {
    close = resolve;
  });
  const document = new Promise<PdfDocument>((resolve, reject) => {
    withPdf(file, (opened) => {
      resolve(opened);
      return closed;
    }).catch(reject);
  });
  document.catch(() => {});
  return { document, close };
}

async function readDocument(document: PdfDocument): Promise<FileInfo> {
  // Some files open without a password, but still need one to be changed.
  const { info } = await document.getMetadata();
  if ('EncryptFilterName' in info && info.EncryptFilterName) throw hasPassword();
  const pages = document.numPages;
  return {
    pages,
    preview: pages > limits.maxPages ? undefined : await drawFirstPage(document),
  };
}

const hasPassword = () => new ToolError('Has a password. Unlock it first.');

/** Undefined when the page can't be drawn. The file may still be fine to work with. */
async function drawFirstPage(document: PdfDocument): Promise<Blob | undefined> {
  const page = await document.getPage(1);
  try {
    const size = page.getViewport({ scale: 1 });
    const scale = Math.min(preview.width / size.width, preview.height / size.height);
    const viewport = page.getViewport({ scale });
    const canvas = window.document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const drawing = page.render({ canvas, viewport });
    const timer = setTimeout(() => drawing.cancel(), preview.timeout);
    await drawing.promise.finally(() => clearTimeout(timer));
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined)));
  } catch {
    return undefined;
  }
}
