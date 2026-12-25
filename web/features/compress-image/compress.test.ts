import { describe, expect, it } from 'vitest';
import { fitUnder, pngColors, presetQuality } from './compress';

/** Like a real encoder: more quality and more pixels need more bytes. */
const encoder = (full: number) => (quality: number, scale: number) =>
  Promise.resolve(new Blob([new Uint8Array(Math.round(full * quality * scale ** 2))]));

describe('fitUnder', () => {
  it('finds the best quality that fits', async () => {
    const { blob, scale } = await fitUnder(60_000, encoder(100_000));
    expect(scale).toBe(1);
    expect(blob.size).toBeLessThanOrEqual(60_000);
    expect(blob.size).toBeGreaterThan(57_000);
  });

  it('makes the picture smaller only when quality is not enough', async () => {
    const { blob, scale } = await fitUnder(20_000, encoder(1_000_000));
    expect(scale).toBeLessThan(1);
    expect(blob.size).toBeLessThanOrEqual(20_000);
  });

  it('gives up with the smallest try', async () => {
    const { blob } = await fitUnder(10, () => Promise.resolve(new Blob(['x'.repeat(50)])));
    expect(blob.size).toBe(50);
  });
});

it('gives a PNG fewer colors for a smaller file', () => {
  expect(pngColors(presetQuality.better)).toBeUndefined();
  expect(pngColors(presetQuality.recommended)).toBe(256);
  expect(pngColors(presetQuality.smallest)).toBe(64);
});
