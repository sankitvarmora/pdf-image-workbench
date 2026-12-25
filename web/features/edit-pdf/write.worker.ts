import { handleJob } from '@/lib/worker-job';
import { baseline, lineHeight, textFont, type PageItem, type TextItem } from './items';
import { writeItems } from './write-items';

export interface WriteInput {
  file: File;
  items: readonly PageItem[];
  /** Put after the name, such as "-signed". */
  ending: string;
}

handleJob(({ file, items, ending }: WriteInput, onProgress) =>
  writeItems(file, items, ending, drawText, onProgress),
);

/** Sharp in print: 300 pixels in an inch. */
const pixelsPerPoint = 300 / 72;

async function drawText(item: TextItem): Promise<Uint8Array> {
  const canvas = new OffscreenCanvas(
    Math.ceil(item.width * pixelsPerPoint),
    Math.ceil(item.height * pixelsPerPoint),
  );
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.scale(canvas.width / item.width, canvas.height / item.height);
  context.font = `${item.size}px ${textFont}`;
  context.fillStyle = item.color;
  item.text.split('\n').forEach((line, index) => {
    context.fillText(line, 0, (index * lineHeight + baseline) * item.size);
  });
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return new Uint8Array(await blob.arrayBuffer());
}
