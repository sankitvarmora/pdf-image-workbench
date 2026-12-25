import { openModel, runModel, type Model } from '@/lib/onnx/run-model';
import { ToolError } from '@/lib/tool-job';
import { readTile, type Tile } from './tiles';

/** The model comes first, and then one tile after another. */
export type TileMessage =
  | { type: 'open'; bytes: Uint8Array<ArrayBuffer> }
  | { type: 'tile'; tile: Tile; data: Float32Array<ArrayBuffer>; width: number; height: number };

export type TileAnswer =
  | { type: 'opened' }
  | { type: 'tile'; pixels: Uint8ClampedArray<ArrayBuffer> }
  | { type: 'error'; message?: string };

let model: Model | undefined;

self.onmessage = async ({ data: message }: MessageEvent<TileMessage>) => {
  const answer = (data: TileAnswer, transfer: Transferable[] = []) =>
    self.postMessage(data, { transfer });
  try {
    if (message.type === 'open') {
      model = await openModel(message.bytes);
      answer({ type: 'opened' });
    } else {
      if (!model) throw new Error('No model');
      const { data, width, height, tile } = message;
      const pixels = readTile(await runModel(model, data, width, height), tile);
      answer({ type: 'tile', pixels }, [pixels.buffer]);
    }
  } catch (error) {
    answer({ type: 'error', message: error instanceof ToolError ? error.message : undefined });
  }
};
