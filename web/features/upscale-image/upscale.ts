import { workersAtOnce } from '@/lib/device';
import { swapExtension } from '@/lib/file-name';
import { extensionOf, pictureType } from '@/lib/image/formats';
import { readImageSize } from '@/lib/image/image-size';
import { loadModel } from '@/lib/onnx/run-model';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import type { TileAnswer, TileMessage } from './tile.worker';
import { cutTile, modelScale, tilesOf } from './tiles';

export interface UpscaleSettings {
  scale: '2' | '4';
}

/** iPhones can't draw more in one picture. */
const maxNewPixels = 16_000_000;

/**
 * Makes a picture larger and adds detail. Runs on the page and gives the tiles to several
 * workers, because the model is slow and each worker uses one processor.
 */
export async function upscale(
  file: File,
  { scale: chosen }: UpscaleSettings,
  { signal, onProgress }: ToolJob,
): Promise<File> {
  const scale = Number(chosen);
  const size = await readImageSize(file);
  if (size && size.width * size.height * scale ** 2 > maxNewPixels) {
    const most = maxNewPixels / scale ** 2 / 1_000_000;
    throw new ToolError(
      scale === 4 && size.width * size.height * 4 <= maxNewPixels
        ? `This picture is too large to make 4 times larger. Choose 2 times, or a picture under ${most} megapixel.`
        : 'This picture is large already, so there’s nothing to gain. Choose one under 4 megapixels.',
    );
  }

  onProgress({ step: 0, action: 'Getting ready', percent: 0 });
  const model = await loadModel('upscale', (percent) => onProgress({ percent }), signal);
  const picture = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const workers: TileWorker[] = [];
  try {
    const { width, height } = picture;
    const pixels = pixelsOf(picture);
    const tiles = tilesOf(width, height);
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d');
    if (!context) throw tooLarge();
    context.imageSmoothingQuality = 'high';

    let next = 0;
    let done = 0;
    const work = async () => {
      const worker = new TileWorker(signal);
      workers.push(worker);
      await worker.ask({ type: 'open', bytes: model });
      if (done === 0) onProgress({ step: 1, action: undefined, percent: 0 });
      while (next < tiles.length) {
        const tile = tiles[next++];
        const input = cutTile(pixels, { width, height }, tile);
        const answer = await worker.ask({ type: 'tile', tile, ...input }, [input.data.buffer]);
        if (answer.type !== 'tile') throw new Error('No tile');
        await drawTile(context, answer.pixels, tile.width * modelScale, {
          x: tile.x * scale,
          y: tile.y * scale,
          width: tile.width * scale,
          height: tile.height * scale,
        });
        done += 1;
        onProgress({ percent: (done / tiles.length) * 95 });
      }
    };
    await Promise.all(Array.from({ length: Math.min(tiles.length, workersAtOnce()) }, work));

    const type = await pictureType(file);
    if (type !== 'image/jpeg') {
      // The model knows only solid colors, so what was clear comes from the picture itself.
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
    if (!blob) throw tooLarge();
    signal.throwIfAborted();
    // A browser that can't write WebP makes a PNG.
    const name = swapExtension(file.name, extensionOf(blob.type), `-${scale}x`);
    return new File([blob], name, { type: blob.type });
  } finally {
    for (const worker of workers) worker.stop();
    picture.close();
    canvas.width = 0;
  }
}

const tooLarge = () =>
  new ToolError('This picture is too large for this device. Try again on a computer.');

function pixelsOf(picture: ImageBitmap): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw tooLarge();
  context.drawImage(picture, 0, 0);
  const { data } = context.getImageData(0, 0, picture.width, picture.height);
  canvas.width = 0;
  return data;
}

async function drawTile(
  context: CanvasRenderingContext2D,
  pixels: Uint8ClampedArray<ArrayBuffer>,
  width: number,
  place: { x: number; y: number; width: number; height: number },
) {
  const image = new ImageData(pixels, width);
  if (image.width === place.width) {
    context.putImageData(image, place.x, place.y);
    return;
  }
  const tile = await createImageBitmap(image, {
    resizeWidth: place.width,
    resizeHeight: place.height,
    resizeQuality: 'high',
  });
  context.drawImage(tile, place.x, place.y);
  tile.close();
}

/** A worker that answers one question at a time. */
class TileWorker {
  private readonly worker = new Worker(new URL('./tile.worker.ts', import.meta.url), {
    type: 'module',
  });

  constructor(private readonly signal: AbortSignal) {}

  ask(message: TileMessage, transfer: Transferable[] = []): Promise<TileAnswer> {
    return new Promise<TileAnswer>((resolve, reject) => {
      const abort = () => reject(this.signal.reason);
      if (this.signal.aborted) return abort();
      this.signal.addEventListener('abort', abort, { once: true });
      const settle = (finish: () => void) => {
        this.signal.removeEventListener('abort', abort);
        finish();
      };
      this.worker.onmessage = ({ data }: MessageEvent<TileAnswer>) =>
        settle(() => {
          if (data.type !== 'error') resolve(data);
          else reject(data.message ? new ToolError(data.message) : new Error('Failed'));
        });
      this.worker.onerror = () => settle(() => reject(new Error('The worker stopped')));
      this.worker.postMessage(message, transfer);
    });
  }

  stop() {
    this.worker.terminate();
  }
}
