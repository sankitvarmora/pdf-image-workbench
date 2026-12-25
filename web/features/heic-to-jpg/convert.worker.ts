import { openHeic } from '@/lib/heic/open-heic';
import { drawPicture, editPictures } from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import type { PhotoSettings } from './heic-to-jpg';

export interface ConvertInput {
  files: File[];
  settings: PhotoSettings;
}

handleJob(({ files, settings }: ConvertInput, onProgress) =>
  editPictures(files, onProgress, '', async (file) => {
    const picture = await openHeic(file);
    try {
      const { width, height } = picture;
      return await drawPicture(
        { name: file.name, type: settings.type, width, height },
        (context) => context.drawImage(picture, 0, 0),
        Number(settings.quality) / 100,
      );
    } finally {
      picture.close();
    }
  }),
);
