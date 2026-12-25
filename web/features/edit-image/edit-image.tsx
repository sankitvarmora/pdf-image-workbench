'use client';

import { ToolPage } from '@/components/tool-page/tool-page';

import { imageAccept, imageAcceptLabel } from '@/lib/image/formats';
import { readImage } from '@/lib/image/read-image';
import { getTool } from '@/lib/tools';
import { runWorker } from '@/lib/worker-job';
import { isEdited, noEdits, type ImageEdits } from './edit';
import type { EditInput } from './edit.worker';
import { ImageEditor } from './image-editor';

export function EditImage() {
  return (
    <ToolPage<ImageEdits>
      tool={getTool('edit-image')}
      accept={imageAccept}
      acceptLabel={imageAcceptLabel}
      fileNoun="image"
      maxFiles={1}
      readFile={readImage}
      Editor={ImageEditor}
      defaultOptions={noEdits}
      checkOptions={(edits) => (isEdited(edits) ? undefined : 'Change something first.')}
      process={([file], edits, job) =>
        runWorker<EditInput, File>(
          new Worker(new URL('./edit.worker.ts', import.meta.url), { type: 'module' }),
          { file, edits, ending: '-edited' },
          job,
        )
      }
      verb={{ action: 'Edit', working: 'Saving your changes' }}
      steps={['Saving your picture']}
      resultNoun="image"
    />
  );
}
