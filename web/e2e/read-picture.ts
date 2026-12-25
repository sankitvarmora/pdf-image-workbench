import type { Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { expect, type Result } from './tool';

/** Red, green, blue, and how solid it is, from 0 to 255. */
export type Color = [number, number, number, number];

export interface Picture {
  type: 'jpg' | 'png' | 'webp';
  width: number;
  height: number;
  /** The colors in the middle of each quarter. */
  corners: Record<'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight', Color>;
  middle: Color;
}

/** Opens a picture in the browser, which fails if it isn't valid. */
export async function readPicture(page: Page, { name, bytes }: Result): Promise<Picture> {
  const start = Buffer.from(bytes.subarray(0, 12)).toString('latin1');
  const type = start.startsWith('\xff\xd8')
    ? 'jpg'
    : start.startsWith('\x89PNG')
      ? 'png'
      : start.endsWith('WEBP')
        ? 'webp'
        : undefined;
  if (!type) throw new Error(`${name} isn't a picture`);
  expect(name.split('.').at(-1), 'ending of the name').toBe(type);

  const base64 = Buffer.from(bytes).toString('base64');
  const read = await page.evaluate(async (text) => {
    const data = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
    const picture = await createImageBitmap(new Blob([data]));
    const { width, height } = picture;
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (!context) throw new Error('No canvas');
    context.drawImage(picture, 0, 0);
    const at = (x: number, y: number) =>
      [...context.getImageData(Math.floor(width * x), Math.floor(height * y), 1, 1).data] as [
        number,
        number,
        number,
        number,
      ];
    const corners = {
      topLeft: at(0.25, 0.25),
      topRight: at(0.75, 0.25),
      bottomLeft: at(0.25, 0.75),
      bottomRight: at(0.75, 0.75),
    };
    return { width, height, corners, middle: at(0.5, 0.5) };
  }, base64);
  return { type, ...read };
}

const named = {
  red: [255, 0, 0, 255],
  green: [0, 255, 0, 255],
  blue: [0, 0, 255, 255],
  yellow: [255, 255, 0, 255],
  white: [255, 255, 255, 255],
} as const;

/** Compares colors, but allows what a JPG changes. */
export function expectColor(color: Color, name: keyof typeof named | 'clear') {
  if (name === 'clear') return expect(color[3], 'how solid it is').toBe(0);
  const distance = Math.max(...named[name].map((value, index) => Math.abs(value - color[index])));
  expect(distance, `${color.join(', ')} is ${name}`).toBeLessThan(16);
}

/** The files of a ZIP, by name. */
export function readZip({ name, bytes }: Result): Result[] {
  expect(name).toMatch(/\.zip$/);
  return Object.entries(unzipSync(bytes)).map(([entry, content]) => ({
    name: entry,
    bytes: content,
  }));
}
