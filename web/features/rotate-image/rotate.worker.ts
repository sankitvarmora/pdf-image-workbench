import { pictureType } from '@/lib/image/formats';
import { drawPicture, editPictures, openPicture } from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import { paintRotated, rotatedSize, type RotateSettings } from './rotate';

export interface RotateInput {
  files: File[];
  settings: RotateSettings;
}

handleJob(({ files, settings }: RotateInput, onProgress) =>
  editPictures(files, onProgress, '-rotated', async (file) => {
    const type = await pictureType(file);
    const picture = await openPicture(file);
    try {
      return await drawPicture(
        { name: file.name, type, ...rotatedSize(picture, settings.turn) },
        (context) => paintRotated(context, picture, settings),
      );
    } finally {
      picture.close();
    }
  }),
);
