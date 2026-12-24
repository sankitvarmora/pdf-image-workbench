import { expect, it } from 'vitest';
import { formatBytes } from './format';

it.each([
  [0, '0 KB'],
  [12, '1 KB'],
  [204_800, '200 KB'],
  [1_048_575, '1.0 MB'],
  [8_808_038, '8.4 MB'],
])('formats %d bytes as %s', (bytes, expected) => {
  expect(formatBytes(bytes)).toBe(expected);
});
