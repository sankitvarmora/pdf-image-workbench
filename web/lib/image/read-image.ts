import type { FileInfo } from '@/components/tool-page/tool-page';
import { ToolError } from '@/lib/tool-job';
import { limits, maxPixels } from '@/src/config/limits';
import { readImageSize } from './image-size';

/** Makes previews one after another in its own worker, which stops when it runs out. */
class PreviewLane {
  waiting = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private worker?: Worker;

  read(file: File): Promise<FileInfo> {
    this.waiting += 1;
    const result = this.queue.then(() => this.readNow(file));
    this.queue = result
      .catch(() => {})
      .then(() => {
        this.waiting -= 1;
        if (this.waiting > 0) return;
        this.worker?.terminate();
        this.worker = undefined;
      });
    return result;
  }

  private readNow(file: File): Promise<FileInfo> {
    const worker = (this.worker ??= new Worker(new URL('./preview.worker.ts', import.meta.url), {
      type: 'module',
    }));
    return new Promise((resolve, reject) => {
      worker.onmessage = ({ data }: MessageEvent<Blob | undefined>) =>
        data ? resolve({ preview: data }) : reject(new Error("Can't be read"));
      worker.onerror = () => reject(new Error('The worker stopped'));
      worker.postMessage(file);
    });
  }
}

let lanes: PreviewLane[] | undefined;

/**
 * Makes a small preview, for a tool's `readFile`. Throws when the picture is damaged, and
 * a ToolError when it has too many pixels, before anything opens it. A tile must never show
 * the picture itself: a 12 MP photo takes 48 MB once it's opened.
 */
export async function readImage(file: File): Promise<FileInfo> {
  const size = await readImageSize(file);
  // Also stops SVG, which can hold scripts and links, and types whose size we can't check.
  if (!size) throw new ToolError("Can't be read");
  if (size.width * size.height > maxPixels) {
    throw new ToolError(`Over ${limits.maxMegapixels} megapixels`);
  }
  // Browsers other than Safari can't open HEIC, but tools can.
  if (/\.hei[cf]$/i.test(file.name) || typeof OffscreenCanvas === 'undefined') {
    return {};
  }
  // Two at most, because each one has a full-size picture open.
  lanes ??= Array.from(
    { length: navigator.hardwareConcurrency >= 4 ? 2 : 1 },
    () => new PreviewLane(),
  );
  return lanes.reduce((least, lane) => (lane.waiting < least.waiting ? lane : least)).read(file);
}
