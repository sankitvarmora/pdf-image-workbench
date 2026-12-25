import { ToolError } from '@/lib/tool-job';
import { readImageSize } from '@/lib/image/image-size';
import { maxPixels } from '@/src/config/limits';

// Makes pictures ready for a page. Runs on the page, with small pictures only.

export interface ReadyPicture {
  picture: Blob;
  width: number;
  height: number;
}

/** Sharp enough on a printed page, and small enough to keep in memory. */
const longestSide = 2000;
const unreadable = () => new ToolError('This picture can’t be opened. Choose a JPG, PNG or WebP.');

export async function readyPicture(file: File, isSignature = false): Promise<ReadyPicture> {
  const size = await readImageSize(file);
  if (!size || size.width * size.height > maxPixels) throw unreadable();
  const opened = await createImageBitmap(file).catch(() => {
    throw unreadable();
  });
  const scale = Math.min(1, longestSide / Math.max(opened.width, opened.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(opened.width * scale));
  canvas.height = Math.max(1, Math.round(opened.height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: isSignature });
  if (!context) throw unreadable();
  context.drawImage(opened, 0, 0, canvas.width, canvas.height);
  opened.close();
  if (isSignature) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    clearPaper(pixels.data);
    context.putImageData(pixels, 0, 0);
    return cutOut(canvas);
  }
  const isPhoto = file.type === 'image/jpeg';
  return {
    picture: await toBlob(canvas, isPhoto ? 'image/jpeg' : 'image/png'),
    width: canvas.width,
    height: canvas.height,
  };
}

/** Makes the paper behind a photographed signature clear, so the page shows through. */
export function clearPaper(pixels: Uint8ClampedArray) {
  const brightness = (at: number) =>
    pixels[at] * 0.3 + pixels[at + 1] * 0.59 + pixels[at + 2] * 0.11;
  // The paper is most of the picture, also in a photo with little light.
  const counts = new Uint32Array(256);
  let solid = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue;
    counts[Math.round(brightness(at))] += 1;
    solid += 1;
  }
  // A picture that is mostly clear already has no paper.
  if (solid < pixels.length / 8) return;
  let paper = 255;
  for (let seen = 0; paper > 0 && seen < solid * 0.4; paper -= 1) seen += counts[paper];
  const light = paper * 0.86;
  const dark = paper * 0.55;
  for (let at = 0; at < pixels.length; at += 4) {
    const share = Math.min(1, Math.max(0, (light - brightness(at)) / Math.max(1, light - dark)));
    pixels[at + 3] *= share;
  }
}

/** The letters in a handwriting font, as a picture. */
export async function typedSignature(text: string, color: string): Promise<ReadyPicture> {
  const font = `160px ${signatureFont}`;
  await document.fonts.load(font, text).catch(() => {});
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw unreadable();
  context.font = font;
  canvas.width = Math.min(4000, Math.ceil(context.measureText(text).width) + 160);
  canvas.height = 360;
  // A new size resets the canvas.
  context.font = font;
  context.fillStyle = color;
  context.fillText(text, 80, 220);
  return cutOut(canvas);
}

export const signatureFont = 'Caveat, "Segoe Script", cursive';

/** The canvas without its clear borders. */
async function cutOut(canvas: HTMLCanvasElement): Promise<ReadyPicture> {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, width, height).data;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; pixels && y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] < 24) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) throw new ToolError('We found no signature in this picture.');
  const part = document.createElement('canvas');
  part.width = right - left + 1;
  part.height = bottom - top + 1;
  part.getContext('2d')?.drawImage(canvas, -left, -top);
  return { picture: await toBlob(part, 'image/png'), width: part.width, height: part.height };
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(unreadable())), type, 0.9),
  );
