// Opens, draws and saves pictures. Only for Web Workers.

import { swapExtension } from '@/lib/file-name';
import { isOutOfMemory } from '@/lib/pdf/read-bytes';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import { zipFiles } from '@/lib/zip';
import { extensionOf } from './formats';

export type Context2D = OffscreenCanvasRenderingContext2D;

const highQuality = 0.92;

const tooLarge = (name: string) =>
  new ToolError(`${name} is too large for this device. Try a smaller picture, or a computer.`);

/** Opens a picture the right way up. Close it after use. */
export async function openPicture(file: File): Promise<ImageBitmap> {
  if (typeof OffscreenCanvas === 'undefined') {
    throw new ToolError('This browser is too old for this tool. Update it, then try again.');
  }
  try {
    return await createImageBitmap(file);
  } catch (error) {
    if (isOutOfMemory(error)) throw tooLarge(file.name);
    throw new ToolError(
      `${file.name} can't be opened. It may have been moved or changed. Add it again, then try again.`,
    );
  }
}

interface NewPicture {
  name: string;
  width: number;
  height: number;
  type: string;
}

/** Draws, lets `read` use the result, and gives the memory back. */
async function withCanvas<Result>(
  { name, width, height, type }: NewPicture,
  paint: (context: Context2D) => void,
  read: (canvas: OffscreenCanvas, context: Context2D) => Result | Promise<Result>,
): Promise<Result> {
  const canvas = new OffscreenCanvas(width, height);
  try {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    if (type === 'image/jpeg') {
      context.fillStyle = 'white';
      context.fillRect(0, 0, width, height);
    }
    context.imageSmoothingQuality = 'high';
    paint(context);
    return await read(canvas, context);
  } catch {
    // Phones refuse a canvas over a certain size.
    throw tooLarge(name);
  } finally {
    canvas.width = 0;
  }
}

/** Makes a new picture. JPGs get a white background, because they can't be transparent. */
export function drawPicture(
  picture: NewPicture,
  paint: (context: Context2D) => void,
  quality = highQuality,
): Promise<Blob> {
  // Browsers that can't write WebP make a PNG. The new name follows the real type.
  return withCanvas(picture, paint, (canvas) =>
    canvas.convertToBlob({ type: picture.type, quality }),
  );
}

/** The colors of every pixel: red, green, blue and how solid it is. */
export function drawPixels(picture: NewPicture, paint: (context: Context2D) => void) {
  return withCanvas(
    picture,
    paint,
    (_, context) => context.getImageData(0, 0, picture.width, picture.height).data,
  );
}

/** Does the same work on each picture, one at a time. Several come back as a ZIP. */
export async function editPictures(
  files: readonly File[],
  onProgress: ToolJob['onProgress'],
  ending: string,
  edit: (file: File) => Promise<Blob>,
): Promise<File> {
  const results: File[] = [];
  onProgress({ step: 0, percent: 0 });
  for (const [index, file] of files.entries()) {
    const blob = await edit(file);
    const { type } = blob;
    results.push(new File([blob], swapExtension(file.name, extensionOf(type), ending), { type }));
    onProgress({ percent: ((index + 1) / files.length) * 100 });
  }
  return results.length === 1 ? results[0] : zipFiles(results, 'images.zip');
}
