import { expect, it } from 'vitest';
import { fontSize, markPlaces } from './watermark';

const picture = { width: 1000, height: 500 };
const text = { width: 200, height: 40 };

it('makes long text fit in the picture', () => {
  expect(fontSize(picture, 'medium', 300)).toBeCloseTo(35);
  const pixels = fontSize(picture, 'large', 5000);
  expect((pixels / 100) * 5000).toBeCloseTo(900);
});

it.each(['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'] as const)(
  'keeps the text inside the picture at %s',
  (place) => {
    const [{ x, y }, ...others] = markPlaces(picture, text, place);
    expect(others).toEqual([]);
    expect(x - text.width / 2).toBeGreaterThanOrEqual(0);
    expect(x + text.width / 2).toBeLessThanOrEqual(picture.width);
    expect(y - text.height / 2).toBeGreaterThanOrEqual(0);
    expect(y + text.height / 2).toBeLessThanOrEqual(picture.height);
  },
);

it('covers the whole picture', () => {
  const marks = markPlaces(picture, text, 'repeat');
  expect(marks.length).toBeGreaterThan(8);
  expect(marks.length).toBeLessThan(200);
});
