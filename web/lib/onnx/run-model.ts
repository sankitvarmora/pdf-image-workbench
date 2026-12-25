import type * as Ort from 'onnxruntime-web';
import { ToolError } from '@/lib/tool-job';
import { engineVersion, models, modelsVersion, type ModelName } from './models';

// Runs an AI model on this device with ONNX Runtime. Only for Web Workers, except `loadModel`.

/** The address of our CDN. Without one, the site serves the files itself. */
const cdn = process.env.NEXT_PUBLIC_ASSETS_URL ?? '';

export type Model = Ort.InferenceSession;

const notLoaded = () =>
  new ToolError('A part of this tool couldn’t be loaded. Check your connection, then try again.');

/** Downloads a model. The browser keeps it, so the next time is quick. */
export async function loadModel(
  name: ModelName,
  onPercent: (percent: number) => void,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  const { file, bytes, parts } = models[name];
  const result = new Uint8Array(bytes);
  let at = 0;
  try {
    for (let part = 0; part < parts; part++) {
      const address = `${cdn}/models/${modelsVersion}/${file}.${part}`;
      const response = await fetch(address, { signal });
      if (!response.ok || !response.body) throw new Error(`${response.status}`);
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        result.set(value, at);
        at += value.length;
        onPercent((at / bytes) * 100);
      }
    }
    if (at !== bytes) throw new Error('Not complete');
  } catch {
    signal?.throwIfAborted();
    throw notLoaded();
  }
  return result;
}

let engine: Promise<typeof Ort> | undefined;

function loadEngine(): Promise<typeof Ort> {
  engine ??= (async () => {
    const files = `${cdn}/onnx/${engineVersion}/`;
    // Not a part of our own JavaScript, because it looks for its WASM file beside itself.
    const ort = (await import(
      /* turbopackIgnore: true */ `${files}ort.wasm.min.mjs`
    )) as typeof Ort;
    ort.env.wasm.wasmPaths = files.startsWith('http') ? files : `${self.location.origin}${files}`;
    // More need a page that no other site can open, which we don't have.
    ort.env.wasm.numThreads = 1;
    ort.env.logLevel = 'error';
    return ort;
  })();
  return engine;
}

/** Gets a model ready to run. */
export async function openModel(bytes: Uint8Array): Promise<Model> {
  let ort: typeof Ort;
  try {
    ort = await loadEngine();
  } catch {
    throw notLoaded();
  }
  return ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
}

/** Runs a model with one picture: red, then green, then blue, for every pixel. */
export async function runModel(
  model: Model,
  data: Float32Array,
  width: number,
  height: number,
): Promise<Float32Array> {
  const { Tensor } = await loadEngine();
  const input = new Tensor('float32', data, [1, 3, height, width]);
  const results = await model.run({ [model.inputNames[0]]: input });
  const output = results[model.outputNames[0]].data;
  if (!(output instanceof Float32Array)) throw new Error('Unexpected output');
  return output;
}
