import { pictureType } from '@/lib/image/formats';
import { drawPicture, editPictures, openPicture } from '@/lib/image/picture';
import { handleJob } from '@/lib/worker-job';
import { editedSize, paintEdits, type ImageEdits } from './edit';

export interface EditInput {
  file: File;
  edits: ImageEdits;
  /** Put after the name, such as "-edited". */
  ending: string;
}

handleJob(({ file, edits, ending }: EditInput, onProgress) =>
  editPictures([file], onProgress, ending, async () => {
    const type = await pictureType(file);
    const picture = await openPicture(file);
    try {
      const size = editedSize(picture, edits);
      return await drawPicture({ name: file.name, type, ...size }, (context) =>
        paintEdits(context, picture, edits, size),
      );
    } finally {
      picture.close();
    }
  }),
);
