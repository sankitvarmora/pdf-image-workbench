import { pictureType } from '@/lib/image/formats';
import { drawPicture, editPictures, openPicture, type Context2D } from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import { fontSize, markPlaces, tilt, type WatermarkSettings } from './watermark';

export interface WatermarkInput {
  files: File[];
  settings: WatermarkSettings;
}

handleJob(({ files, settings }: WatermarkInput, onProgress) =>
  editPictures(files, onProgress, '-watermark', async (file) => {
    const type = await pictureType(file);
    const picture = await openPicture(file);
    try {
      const { width, height } = picture;
      return await drawPicture({ name: file.name, type, width, height }, (context) => {
        context.drawImage(picture, 0, 0);
        paintWatermark(context, { width, height }, settings);
      });
    } finally {
      picture.close();
    }
  }),
);

function paintWatermark(
  context: Context2D,
  picture: { width: number; height: number },
  { text, place, size, color, isFaint }: WatermarkSettings,
) {
  // The device's own font, which also has the letters of Indian scripts.
  const setFont = (pixels: number) => (context.font = `600 ${pixels}px sans-serif`);
  setFont(100);
  const pixels = fontSize(picture, size, context.measureText(text).width);
  setFont(pixels);
  const mark = { width: context.measureText(text).width, height: pixels };

  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.globalAlpha = isFaint ? 0.35 : 0.85;
  context.fillStyle = color;
  // A thin edge in the other color, so it can be read on any picture.
  context.strokeStyle = color === 'white' ? 'black' : 'white';
  context.lineWidth = pixels / 25;
  context.lineJoin = 'round';
  for (const { x, y } of markPlaces(picture, mark, place)) {
    context.save();
    context.translate(x, y);
    if (place === 'repeat') context.rotate(tilt);
    context.strokeText(text, 0, 0);
    context.fillText(text, 0, 0);
    context.restore();
  }
}
