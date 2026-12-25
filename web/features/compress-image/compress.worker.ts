import UPNG from '@pdf-lib/upng';
import { pictureType } from '@/lib/image/formats';
import {
  drawPicture,
  drawPixels,
  editPictures,
  openPicture,
  type Context2D,
} from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import { fitUnder, pngColors, presetQuality, type EncodePicture, type ImageGoal } from './compress';

export interface CompressImagesInput {
  files: File[];
  goal: ImageGoal;
}

export interface CompressImagesOutput {
  file: File;
  /** How many pictures got fewer pixels, or are still over the size. */
  shrunk: number;
  missed: number;
}

handleJob(
  async ({ files, goal }: CompressImagesInput, onProgress): Promise<CompressImagesOutput> => {
    let shrunk = 0;
    let missed = 0;
    const file = await editPictures(files, onProgress, '-small', async (input) => {
      const type = await pictureType(input);
      // Already fits, so it keeps its quality.
      const original = input.slice(0, input.size, type);
      if ('maxBytes' in goal && input.size <= goal.maxBytes) return original;

      const picture = await openPicture(input);
      try {
        const encode = encoderFor(input.name, picture, type);
        if ('preset' in goal) {
          const blob = await encode(presetQuality[goal.preset], 1);
          return blob.size < input.size ? blob : original;
        }
        const { blob, scale } = await fitUnder(goal.maxBytes, encode);
        if (scale < 1) shrunk += 1;
        if (blob.size > goal.maxBytes) missed += 1;
        return blob;
      } finally {
        picture.close();
      }
    });
    return { file, shrunk, missed };
  },
);

function encoderFor(name: string, picture: ImageBitmap, type: string): EncodePicture {
  return async (quality, scale) => {
    const width = Math.max(1, Math.round(picture.width * scale));
    const height = Math.max(1, Math.round(picture.height * scale));
    const paint = (context: Context2D) => context.drawImage(picture, 0, 0, width, height);
    const colors = type === 'image/png' ? pngColors(quality) : undefined;
    if (colors === undefined) return drawPicture({ name, type, width, height }, paint, quality);
    const pixels = await drawPixels({ name, type, width, height }, paint);
    return new Blob([UPNG.encode([pixels.buffer], width, height, colors)], { type });
  };
}
