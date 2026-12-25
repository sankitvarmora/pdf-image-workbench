// Cuts a picture into tiles for the model, and puts its answers into the new picture. No browser
// code, so Vitest can test it.

/** The model makes everything this many times larger. */
export const modelScale = 4;
/** The model takes a tile with a border around it, so that no seams show. */
export const tileSize = 128;
export const border = 10;

export interface Tile {
  /** Its place in the picture, without the border. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export function tilesOf(width: number, height: number): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < height; y += tileSize) {
    for (let x = 0; x < width; x += tileSize) {
      tiles.push({
        x,
        y,
        width: Math.min(tileSize, width - x),
        height: Math.min(tileSize, height - y),
      });
    }
  }
  return tiles;
}

/**
 * The colors of a tile and its border, as the model wants them. `pixels` is the whole picture.
 * Past its edge, the last pixels repeat.
 */
export function cutTile(
  pixels: Uint8ClampedArray,
  size: { width: number; height: number },
  tile: Tile,
): { data: Float32Array<ArrayBuffer>; width: number; height: number } {
  const width = tile.width + border * 2;
  const height = tile.height + border * 2;
  const data = new Float32Array(width * height * 3);
  for (let row = 0; row < height; row++) {
    const y = Math.min(size.height - 1, Math.max(0, tile.y + row - border));
    for (let column = 0; column < width; column++) {
      const x = Math.min(size.width - 1, Math.max(0, tile.x + column - border));
      const from = (y * size.width + x) * 4;
      const to = row * width + column;
      for (let channel = 0; channel < 3; channel++) {
        data[channel * width * height + to] = pixels[from + channel] / 255;
      }
    }
  }
  return { data, width, height };
}

/** The larger tile without its border, as pixels for a canvas. */
export function readTile(output: Float32Array, tile: Tile): Uint8ClampedArray<ArrayBuffer> {
  const fullWidth = (tile.width + border * 2) * modelScale;
  const plane = fullWidth * (tile.height + border * 2) * modelScale;
  const width = tile.width * modelScale;
  const height = tile.height * modelScale;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const edge = border * modelScale;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y + edge) * fullWidth + x + edge;
      const to = (y * width + x) * 4;
      pixels[to] = output[from] * 255;
      pixels[to + 1] = output[plane + from] * 255;
      pixels[to + 2] = output[plane * 2 + from] * 255;
      pixels[to + 3] = 255;
    }
  }
  return pixels;
}
