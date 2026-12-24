import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolProgress } from '@/lib/tool-job';
import { packStreams, removeUnused } from './clean-up';
import { findPictureSizes } from './picture-sizes';
import {
  findPictures,
  replacePicture,
  shrinkPicture,
  type EncodeJpeg,
  type Level,
  type NewPicture,
} from './pictures';

export type Preset = 'better' | 'recommended' | 'smallest';
/** Either a preset, or the most bytes the new file may have. */
export type CompressGoal = { preset: Preset } | { maxBytes: number };

const presets: Record<Preset, Level> = {
  better: { dpi: 200, quality: 0.85 },
  recommended: { dpi: 150, quality: 0.7 },
  smallest: { dpi: 100, quality: 0.5 },
};

/** What to try for a size, best first. The last one is as far as a page can still be read. */
const levels: readonly Level[] = [
  { dpi: 200, quality: 0.85 },
  { dpi: 180, quality: 0.78 },
  { dpi: 150, quality: 0.72 },
  { dpi: 150, quality: 0.6 },
  { dpi: 130, quality: 0.55 },
  { dpi: 110, quality: 0.5 },
  { dpi: 100, quality: 0.42 },
  { dpi: 90, quality: 0.35 },
  { dpi: 80, quality: 0.3 },
  { dpi: 72, quality: 0.2 },
];
/** Looking in the middle each time, this is how often it can take. */
const maxPasses = Math.ceil(Math.log2(levels.length + 1));

/** A changed picture's description can be a little longer than the old one. */
const spareBytes = 60;
/** The share of the bar for the pictures. Opening and writing are the rest. */
const bar = { start: 5, end: 95 };

/** Makes a PDF smaller. Returns the file as it was if it can't. Runs in compress.worker.ts. */
export async function compressFile(
  file: File,
  goal: CompressGoal,
  encode: EncodeJpeg,
  onProgress: (progress: ToolProgress) => void,
): Promise<Blob> {
  try {
    onProgress({ step: 0, percent: 0 });
    const source = await open(file);
    const { context } = source;
    removeUnused(context);
    await packStreams(context);

    const sizeOf = findPictureSizes(source);
    const pictures = findPictures(context);
    const totalBytes = pictures.reduce((sum, { stream }) => sum + stream.contents.length, 0);
    onProgress({ step: 1, percent: bar.start });

    async function tryLevel(level: Level, pass: number, passes: number) {
      const results: (NewPicture | undefined)[] = [];
      let doneBytes = 0;
      for (const picture of pictures) {
        results.push(await shrinkPicture(picture, sizeOf(picture.ref), level, encode));
        doneBytes += picture.stream.contents.length;
        const share = (pass + doneBytes / totalBytes) / passes;
        onProgress({ percent: bar.start + share * (bar.end - bar.start) });
      }
      return results;
    }

    /** The best quality that fits, or the smallest there is. */
    async function fit(maxBytes: number) {
      const unchanged = new PdfWriter(context, true).finish().size;
      if (unchanged <= maxBytes || pictures.length === 0) return [];
      const savedBy = (results: (NewPicture | undefined)[]) =>
        results.reduce((sum, result, index) => {
          if (!result) return sum;
          return sum + pictures[index].stream.contents.length - result.jpeg.length - spareBytes;
        }, 0);

      let best: (NewPicture | undefined)[] = [];
      let fits = false;
      let low = 0;
      let high = levels.length - 1;
      for (let pass = 0; low <= high; pass++) {
        const middle = (low + high) >> 1;
        const results = await tryLevel(levels[middle], pass, maxPasses);
        if (unchanged - savedBy(results) <= maxBytes) {
          best = results;
          fits = true;
          high = middle - 1;
        } else {
          // Each miss is followed by a smaller try, so the last one is the smallest.
          if (!fits) best = results;
          low = middle + 1;
        }
      }
      return best;
    }

    const results =
      'maxBytes' in goal ? await fit(goal.maxBytes) : await tryLevel(presets[goal.preset], 0, 1);
    results.forEach((result, index) => {
      if (result) replacePicture(pictures[index], result);
    });

    onProgress({ step: 2, percent: bar.end });
    const output = new PdfWriter(context).finish();
    return output.size < file.size ? output : file;
  } catch (error) {
    if (!isOutOfMemory(error)) throw error;
    throw new ToolError('This file is too big to compress on this device. Try a smaller one.');
  }
}

async function open(file: File) {
  const bytes = await readBytes(file);
  try {
    return await openPdf(bytes);
  } catch (error) {
    if (isOutOfMemory(error)) throw error;
    // By its message, because pdf-lib's error classes don't work with instanceof.
    const isLocked = error instanceof Error && error.message.includes('is encrypted');
    throw new ToolError(
      isLocked
        ? 'This file has a password. Unlock it first, then try again.'
        : "This file is damaged and can't be compressed. Choose another file.",
    );
  }
}
