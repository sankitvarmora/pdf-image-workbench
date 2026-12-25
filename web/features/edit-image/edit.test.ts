import { describe, expect, it } from 'vitest';
import { dragFrame, fitFrame, fullFrame, type Frame } from './crop';
import { croppedSize, editedSize, isEdited, mirrorEdits, noEdits, turnEdits } from './edit';
import { applyLook, lookMatrix, noAdjustments } from './look';

const min = { width: 0.1, height: 0.1 };
const half: Frame = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
const rounded = (frame: Frame) =>
  Object.fromEntries(Object.entries(frame).map(([key, value]) => [key, +value.toFixed(4)]));

describe('dragFrame', () => {
  it('stays inside the picture', () => {
    expect(dragFrame(half, 'move', 2, -2, undefined, min)).toEqual({ ...half, x: 0.5, y: 0 });
    expect(dragFrame(half, 'se', 2, 2, undefined, min)).toEqual({ ...half, width: 0.75, height: 0.75 }); // prettier-ignore
  });

  it('never gets smaller than the smallest frame, and never turns over', () => {
    expect(rounded(dragFrame(half, 'nw', 2, 2, undefined, min))).toEqual({
      ...{ x: 0.65, y: 0.65, width: 0.1, height: 0.1 },
    });
  });

  it.each(['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'] as const)(
    'keeps the shape when it is pulled at %s',
    (handle) => {
      for (const [dx, dy] of [
        [0.9, 0.9],
        [-0.9, -0.9],
        [0.1, -0.2],
      ]) {
        // prettier-ignore
        const frame = dragFrame(half, handle, dx, dy, 1, min);
        expect(frame.width).toBeCloseTo(frame.height);
        expect(Math.min(frame.x, frame.y)).toBeGreaterThanOrEqual(-1e-9);
        expect(Math.max(frame.x + frame.width, frame.y + frame.height)).toBeLessThanOrEqual(1 + 1e-9); // prettier-ignore
      }
    },
  );

  it('makes the largest frame of a shape', () => {
    expect(fitFrame(fullFrame, 0.5)).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
    expect(fitFrame({ ...half, x: 0 }, 2)).toEqual({ x: 0, y: 0.25, width: 1, height: 0.5 });
  });
});

describe('edits', () => {
  const corner = { ...noEdits, crop: { x: 0, y: 0, width: 0.5, height: 0.25 } };

  it('keeps the same part after four turns or two mirrors', () => {
    let edits = corner;
    for (let count = 0; count < 4; count++) edits = turnEdits(edits, 'right');
    expect(edits).toEqual(corner);
    expect(mirrorEdits(mirrorEdits(corner))).toEqual(corner);
    expect(turnEdits(turnEdits(corner, 'left'), 'right')).toEqual(corner);
    // The top left is on the top right after a turn to the right.
    expect(turnEdits(corner, 'right').crop).toEqual({ x: 0.75, y: 0, width: 0.25, height: 0.5 });
  });

  it('knows the size of the result', () => {
    const picture = { width: 1200, height: 800 };
    expect(croppedSize(picture, corner)).toEqual({ width: 600, height: 200 });
    expect(editedSize(picture, { ...turnEdits(corner, 'right'), scale: 0.5 })).toEqual({
      ...{ width: 100, height: 300 },
    });
    expect(editedSize(picture, { ...noEdits, scale: 0.00001 })).toEqual({ width: 1, height: 1 });
  });

  it('knows if anything changed', () => {
    expect(isEdited(noEdits)).toBe(false);
    expect(isEdited(corner)).toBe(true);
    expect(isEdited({ ...noEdits, filter: 'gray' })).toBe(true);
  });
});

describe('looks', () => {
  const paint = (...args: Parameters<typeof lookMatrix>) => {
    const pixels = new Uint8ClampedArray([200, 100, 50, 128]);
    const matrix = lookMatrix(...args);
    if (matrix) applyLook(pixels, matrix);
    return [...pixels];
  };

  it('changes nothing without a filter', () => {
    expect(lookMatrix('none', noAdjustments)).toBeUndefined();
  });

  it('makes a picture gray, and leaves how solid it is', () => {
    const [red, green, blue, alpha] = paint('gray', noAdjustments);
    expect(new Set([red, green, blue]).size).toBe(1);
    expect(alpha).toBe(128);
  });

  it('makes it lighter and warmer', () => {
    const lighter = paint('none', { ...noAdjustments, brightness: 50 });
    expect(lighter).toEqual([245, 145, 95, 128]);
    const warmer = paint('none', { ...noAdjustments, warmth: 100 });
    expect(warmer[0]).toBeGreaterThan(200);
    expect(warmer[2]).toBeLessThan(50);
  });
});
