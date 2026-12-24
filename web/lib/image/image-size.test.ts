import { expect, it } from 'vitest';
import { readImageSize } from './image-size';

const text = (value: string) => [...value].map((letter) => letter.charCodeAt(0));
const size = { width: 300, height: 200 };

// Written by hand from each format's description.
const pictures: Record<string, number[]> = {
  PNG: [0x89, ...text('PNG\r\n\x1a\n'), 0, 0, 0, 13, ...text('IHDR'), 0, 0, 1, 44, 0, 0, 0, 200],
  JPEG: [0xff, 0xd8, 0xff, 0xe1, 0, 4, 9, 9, 0xff, 0xff, 0xc2, 0, 17, 8, 0, 200, 1, 44, 3],
  GIF: [...text('GIF89a'), 44, 1, 200, 0],
  // A negative height means that the rows start at the top.
  BMP: [...text('BM'), ...Array<number>(16).fill(0), 44, 1, 0, 0, 0x38, 0xff, 0xff, 0xff],
  'WebP with extras': [...text('RIFF----WEBPVP8X----'), ...[0, 0, 0, 0, 43, 1, 0, 199, 0, 0]],
  'WebP photo': [...text('RIFF----WEBPVP8 ----'), 0, 0, 0, 0x9d, 1, 0x2a, 44, 1, 200, 0],
  // 299 and 199, in 14 bits each.
  'WebP drawing': [...text('RIFF----WEBPVP8L----'), 0x2f, 0x2b, 0xc1, 0x31, 0],
  HEIC: [
    ...text('----ftypheic----ispe'),
    ...[0, 0, 0, 0, 0, 0, 0, 64, 0, 0, 0, 64],
    ...[...text('ispe'), 0, 0, 0, 0, 0, 0, 1, 44, 0, 0, 0, 200],
  ],
};

it.each(Object.entries(pictures))('reads the size of a %s', async (_, bytes) => {
  expect(await readImageSize(new Blob([new Uint8Array(bytes)]))).toEqual(size);
});

it.each([
  ['an empty file', []],
  ['another file', text('%PDF-1.7 and some more text')],
  ['a JPEG that ends early', pictures.JPEG.slice(0, 12)],
  ['a PNG that ends early', pictures.PNG.slice(0, 12)],
])('gives nothing for %s', async (_, bytes) => {
  expect(await readImageSize(new Blob([new Uint8Array(bytes)]))).toBeUndefined();
});
