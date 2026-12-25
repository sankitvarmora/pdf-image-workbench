import { expect, it } from 'vitest';
import { resizedSize, type ResizeSettings } from './resize';

const original = { width: 400, height: 200 };

it.each<[string, ResizeSettings, [number, number]]>([
  ['a width', { by: 'pixels', width: 100, keepShape: true }, [100, 50]],
  ['a height', { by: 'pixels', height: 100, keepShape: true }, [200, 100]],
  ['inside both', { by: 'pixels', width: 100, height: 100, keepShape: true }, [100, 50]],
  ['exactly both', { by: 'pixels', width: 100, height: 100, keepShape: false }, [100, 100]],
  ['a percent', { by: 'percent', percent: 150 }, [600, 300]],
  ['at least one pixel', { by: 'pixels', width: 1, keepShape: true }, [1, 1]],
])('resizes to %s', (_, settings, [width, height]) => {
  expect(resizedSize(original, settings)).toEqual({ width, height });
});
