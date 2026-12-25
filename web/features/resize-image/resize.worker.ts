import { pictureType } from '@/lib/image/formats';
import { drawPicture, editPictures, openPicture } from '@/lib/image/picture';
import { ToolError } from '@/lib/tool-job';
import { handleJob } from '@/lib/worker-job';
import { limits, maxPixels } from '@/src/config/limits';
import { resizedSize, type ResizeSettings } from './resize';

export interface ResizeInput {
  files: File[];
  settings: ResizeSettings;
}

handleJob(({ files, settings }: ResizeInput, onProgress) =>
  editPictures(files, onProgress, '-resized', async (file) => {
    const type = await pictureType(file);
    const picture = await openPicture(file);
    try {
      const size = resizedSize(picture, settings);
      if (size.width * size.height > maxPixels) {
        throw new ToolError(
          `${file.name} would be over ${limits.maxMegapixels} megapixels. Choose a smaller size, then try again.`,
        );
      }
      return await drawPicture({ name: file.name, type, ...size }, (context) =>
        context.drawImage(picture, 0, 0, size.width, size.height),
      );
    } finally {
      picture.close();
    }
  }),
);
