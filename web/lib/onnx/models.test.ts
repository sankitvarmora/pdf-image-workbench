import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { engineVersion, models } from './models';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

it('has the version of the engine that is installed', () => {
  const { version } = JSON.parse(read('node_modules/onnxruntime-web/package.json')) as {
    version: string;
  };
  expect(engineVersion).toBe(version);
});

it('knows how large the model in Git is', () => {
  const { size } = statSync(new URL('../../models/upscale-x4.onnx', import.meta.url));
  expect(models.upscale.bytes).toBe(size);
});
