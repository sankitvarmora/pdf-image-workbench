import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { hevcCodec, readHeic } from './read-heic';

const sample = (name: string) =>
  new Uint8Array(readFileSync(new URL(`../../../test-files/heic/${name}`, import.meta.url)));

it.each([
  ['phone.heic', /^hvc1\.1\.6\.L\d+\.B0$|^hvc1\.\d\.[0-9A-F]+\.L\d+/, true],
  ['phone-av1.heic', /^av01\.\d\.\d\dM\.08$/, false],
])('finds the tiles of %s', (name, codec, hasSettings) => {
  const picture = readHeic(sample(name));
  expect(picture).toMatchObject({ width: 600, height: 1200, columns: 2 });
  expect(picture.tile).toEqual({ width: 512, height: 512 });
  expect(picture.tiles).toHaveLength(6);
  expect(picture.codec).toMatch(codec);
  expect(picture.description !== undefined).toBe(hasSettings);
  expect(picture.changes).toEqual([{ type: 'turn', degrees: 90 }]);
});

it('fails for a file that ends too early, and for another kind of file', () => {
  expect(() => readHeic(sample('corrupted.heic'))).toThrow();
  expect(() => readHeic(new TextEncoder().encode('%PDF-1.7 and more text'))).toThrow();
});

it('names the settings as browsers expect them', () => {
  // Main Still Picture at level 3, as in photos of iPhones.
  const record = [1, 3, 0x70, 0, 0, 0, 0xb0, 0, 0, 0, 0, 0, 90];
  expect(hevcCodec(Uint8Array.from(record))).toBe('hvc1.3.E.L90.B0');
});
