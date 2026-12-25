'use client';

import { ToolPage } from '@/components/tool-page/tool-page';
import { isEdited, noEdits, type ImageEdits } from '@/features/edit-image/edit';
import type { EditInput } from '@/features/edit-image/edit.worker';
import { CropEditor } from '@/features/edit-image/image-editor';
import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';

export function CropImage() {
  return (
    <ToolPage<ImageEdits>
      tool={getTool('crop-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="image"
      maxFiles={1}
      readFile={readImage}
      Editor={CropEditor}
      defaultOptions={noEdits}
      checkOptions={(edits) => (isEdited(edits) ? undefined : 'Drag the frame first.')}
      process={([file], edits, job) =>
        runWorker<EditInput, File>(
          new Worker(new URL('../edit-image/edit.worker.ts', import.meta.url), { type: 'module' }),
          { file, edits, ending: '-cropped' },
          job,
        )
      }
      verb={{ action: 'Crop', working: 'Cropping' }}
      steps={['Saving your picture']}
      resultNoun="image"
    />
  );
}
