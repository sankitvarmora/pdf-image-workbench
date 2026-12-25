import { expect, it } from 'vitest';
import { border, cutTile, modelScale, readTile, tilesOf, tileSize } from './tiles';

it('covers the whole picture once', () => {
  const tiles = tilesOf(300, 130);
  expect(tiles).toHaveLength(6);
  expect(tiles.reduce((sum, { width, height }) => sum + width * height, 0)).toBe(300 * 130);
  expect(tiles.at(-1)).toEqual({ x: 256, y: tileSize, width: 44, height: 2 });
});

it('puts every pixel back in its place', () => {
  const size = { width: 140, height: 6 };
  const pixels = Uint8ClampedArray.from({ length: size.width * size.height * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : (i * 7) % 251,
  );
  for (const tile of tilesOf(size.width, size.height)) {
    const { data, width, height } = cutTile(pixels, size, tile);
    expect([width, height]).toEqual([tile.width + border * 2, tile.height + border * 2]);
    // Stands in for the model: repeats each pixel.
    const larger = new Float32Array(data.length * modelScale ** 2);
    for (let channel = 0; channel < 3; channel++) {
      for (let y = 0; y < height * modelScale; y++) {
        for (let x = 0; x < width * modelScale; x++) {
          larger[(channel * height * modelScale + y) * width * modelScale + x] =
            data[
              (channel * height + Math.floor(y / modelScale)) * width + Math.floor(x / modelScale)
            ];
        }
      }
    }
    const result = readTile(larger, tile);
    for (let y = 0; y < tile.height; y++) {
      for (let x = 0; x < tile.width; x++) {
        const to = (y * modelScale * tile.width * modelScale + x * modelScale) * 4;
        const from = ((tile.y + y) * size.width + tile.x + x) * 4;
        expect(result.slice(to, to + 4)).toEqual(pixels.slice(from, from + 4));
      }
    }
  }
});
