import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readOrientation } from './orientation';

const read = (name: string) =>
  new Uint8Array(readFileSync(new URL(`../../../test-files/image/${name}`, import.meta.url)));

it('reads how the camera held the photo', () => {
  expect(readOrientation(read('turned.jpg'))).toBe(6);
});

it('takes a photo without a note as it is', () => {
  expect(readOrientation(read('normal.jpg'))).toBe(1);
});

it('forgives a file that ends too early', () => {
  const bytes = read('turned.jpg');
  for (const length of [0, 1, 3, 12, 40]) expect(readOrientation(bytes.slice(0, length))).toBe(1);
});
