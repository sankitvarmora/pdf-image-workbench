import { pictureType } from '@/lib/image/formats';
import { drawPicture, drawPixels, openPicture } from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import { makePdf, type PageSettings, type PdfPicture } from './jpg-to-pdf';

export interface JpgToPdfInput {
  files: File[];
  settings: PageSettings;
}

handleJob(({ files, settings }: JpgToPdfInput, onProgress) =>
  makePdf(files, settings, redraw, onProgress),
);

/** Photos become a JPG. A PNG is often a drawing or a screenshot, so it keeps every pixel. */
async function redraw(file: File): Promise<PdfPicture> {
  const isPng = (await pictureType(file)) === 'image/png';
  const picture = await openPicture(file);
  const { width, height } = picture;
  // As a JPG in both cases, for the white background.
  const target = { name: file.name, width, height, type: 'image/jpeg' };
  const paint = (context: { drawImage: (image: ImageBitmap, x: number, y: number) => void }) =>
    context.drawImage(picture, 0, 0);
  try {
    const bytes = isPng
      ? await packRows(await drawPixels(target, paint), width, height)
      : new Uint8Array(await (await drawPicture(target, paint)).arrayBuffer());
    return { width, height, bytes, kind: isPng ? 'rows' : 'jpeg', components: 3 };
  } finally {
    picture.close();
  }
}

/** Rows without the alpha value, each as its difference from the row above, which packs well. */
async function packRows(pixels: Uint8ClampedArray, width: number, height: number) {
  const packer = new CompressionStream('deflate');
  const packed = new Response(packer.readable).arrayBuffer();
  const writer = packer.writable.getWriter();
  for (let y = 0; y < height; y += 1) {
    const row = new Uint8Array(1 + width * 3);
    // PNG filter 2, "up".
    row[0] = 2;
    const start = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      for (let color = 0; color < 3; color += 1) {
        const at = start + x * 4 + color;
        row[1 + x * 3 + color] = pixels[at] - (y > 0 ? pixels[at - width * 4] : 0);
      }
    }
    await writer.write(row);
  }
  await writer.close();
  return new Uint8Array(await packed);
}
