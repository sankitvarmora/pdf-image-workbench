import { ToolError } from '@/lib/tool-job';
import type { EncodeJpeg } from './pictures';

let canvas: OffscreenCanvas | undefined;

/** Uses the browser's own JPEG code. Undefined when the browser can't read the picture. */
export const encodeJpeg: EncodeJpeg = async (source, { width, height, quality }) => {
  if (typeof OffscreenCanvas === 'undefined') {
    throw new ToolError('This browser is too old to compress PDFs. Update it, then try again.');
  }
  // The PDF says how to read the colors, so the numbers must stay as they are.
  const bitmap = await createImageBitmap(
    source instanceof Uint8Array ? new Blob([source], { type: 'image/jpeg' }) : toImageData(source),
    { colorSpaceConversion: 'none', premultiplyAlpha: 'none' },
  ).catch(() => undefined);
  if (!bitmap) return undefined;
  try {
    canvas ??= new OffscreenCanvas(1, 1);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) return undefined;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    bitmap.close();
  }
};

function toImageData({
  pixels,
  width,
  height,
}: {
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}) {
  return new ImageData(pixels, width, height);
}
