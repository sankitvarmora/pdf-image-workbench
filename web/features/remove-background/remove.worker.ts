import { drawPicture, drawPixels, editPictures, openPicture } from '@/lib/image/picture';
import { loadModel, openModel, runModel, type Model } from '@/lib/onnx/run-model';
import { handleJob } from '@/lib/worker-job';
import { enlarge, followEdges, modelSize, toInput, toMask } from './mask';
import type { CutOutSettings } from './remove-background';

export interface CutOutInput {
  files: File[];
  settings: CutOutSettings;
}

/** The edge is worked out at this size. More takes long, and hardly shows. */
const maxEdgeSize = 1200;

handleJob(async ({ files, settings }: CutOutInput, onProgress) => {
  onProgress({ step: 0, action: 'Getting ready', percent: 0 });
  const bytes = await loadModel(
    settings.quality === 'best' ? 'subject' : 'subjectSmall',
    (percent) => onProgress({ percent }),
  );
  onProgress({ percent: undefined });
  const model = await openModel(bytes);
  return editPictures(
    files,
    ({ step, ...change }) =>
      onProgress(step === 0 ? { ...change, step: 1, action: undefined } : change),
    '-no-background',
    (file) => cutOut(file, model, settings.background),
  );
});

async function cutOut(file: File, model: Model, background: CutOutSettings['background']) {
  const picture = await openPicture(file);
  try {
    const { width, height } = picture;
    const { name } = file;
    const scale = Math.min(1, maxEdgeSize / Math.max(width, height));
    const small = {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
    };
    const draw = (size: { width: number; height: number }) =>
      // Anything clear becomes white, as in the pictures that the model learned from.
      drawPixels({ name, type: 'image/jpeg', ...size }, (context) =>
        context.drawImage(picture, 0, 0, size.width, size.height),
      );

    const seen = toInput(await draw({ width: modelSize, height: modelSize }));
    const answer = toMask(await runModel(model, seen, modelSize, modelSize));
    const pixels = await draw(small);
    const light = new Float32Array(small.width * small.height);
    for (let i = 0; i < light.length; i++) {
      const at = i * 4;
      light[i] = (0.299 * pixels[at] + 0.587 * pixels[at + 1] + 0.114 * pixels[at + 2]) / 255;
    }
    const mask = followEdges(
      enlarge(answer, { width: modelSize, height: modelSize }, small.width, small.height),
      light,
      small.width,
      small.height,
    );
    for (let i = 0; i < mask.length; i++) pixels[i * 4 + 3] = Math.round(mask[i] * 255);
    const stencil = await createImageBitmap(new ImageData(pixels, small.width, small.height));

    try {
      const isClear = background === 'none';
      const type = isClear ? 'image/png' : 'image/jpeg';
      return await drawPicture({ name, type, width, height }, (context) => {
        context.clearRect(0, 0, width, height);
        context.drawImage(picture, 0, 0, width, height);
        context.globalCompositeOperation = 'destination-in';
        context.drawImage(stencil, 0, 0, width, height);
        if (isClear) return;
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = 'white';
        context.fillRect(0, 0, width, height);
      });
    } finally {
      stencil.close();
    }
  } finally {
    picture.close();
  }
}
