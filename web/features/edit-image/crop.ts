/** A part of a picture. All values go from 0 to 1, so they fit any size of it. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What is pulled: a corner or an edge, by compass direction. "move" is the whole frame. */
export type Handle = 'n' | 'e' | 's' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | 'move';

export const fullFrame: Frame = { x: 0, y: 0, width: 1, height: 1 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * The frame after a drag. `ratio` is width divided by height in the same 0 to 1 units, or
 * undefined for any shape. The frame stays inside the picture and never gets smaller than `min`.
 */
export function dragFrame(
  frame: Frame,
  handle: Handle,
  dx: number,
  dy: number,
  ratio: number | undefined,
  min: { width: number; height: number },
): Frame {
  if (handle === 'move') {
    return {
      ...frame,
      x: clamp(frame.x + dx, 0, 1 - frame.width),
      y: clamp(frame.y + dy, 0, 1 - frame.height),
    };
  }
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const [west, east] = [handle.includes('w'), handle.includes('e')];
  const [north, south] = [handle.includes('n'), handle.includes('s')];

  if (ratio === undefined) {
    const x = west ? clamp(frame.x + dx, 0, right - min.width) : frame.x;
    const y = north ? clamp(frame.y + dy, 0, bottom - min.height) : frame.y;
    const endX = east ? clamp(right + dx, x + min.width, 1) : right;
    const endY = south ? clamp(bottom + dy, y + min.height, 1) : bottom;
    return { x, y, width: endX - x, height: endY - y };
  }

  const wantedWidth = frame.width + (east ? dx : west ? -dx : 0);
  const wantedHeight = frame.height + (south ? dy : north ? -dy : 0);
  // On a corner, the pointer's larger step counts. An edge has only one.
  const wanted = Math.max(
    west || east ? wantedWidth : 0,
    north || south ? wantedHeight * ratio : 0,
  );
  // How far the frame can grow. Pulled at an edge, it grows to both sides across from it.
  const centerX = frame.x + frame.width / 2;
  const centerY = frame.y + frame.height / 2;
  const roomX = west ? right : east ? 1 - frame.x : 2 * Math.min(centerX, 1 - centerX);
  const roomY = north ? bottom : south ? 1 - frame.y : 2 * Math.min(centerY, 1 - centerY);
  const width = Math.min(Math.max(wanted, min.width, min.height * ratio), roomX, roomY * ratio);
  const height = width / ratio;
  return {
    x: west ? right - width : east ? frame.x : centerX - width / 2,
    y: north ? bottom - height : south ? frame.y : centerY - height / 2,
    width,
    height,
  };
}

/** The largest frame of this shape, with the same middle as the old one where that fits. */
export function fitFrame(frame: Frame, ratio: number): Frame {
  const width = Math.min(1, ratio);
  const height = width / ratio;
  return {
    x: clamp(frame.x + frame.width / 2 - width / 2, 0, 1 - width),
    y: clamp(frame.y + frame.height / 2 - height / 2, 0, 1 - height),
    width,
    height,
  };
}

/** The same part of the picture after a quarter turn. */
export function turnFrame({ x, y, width, height }: Frame, direction: 'left' | 'right'): Frame {
  return direction === 'right'
    ? { x: 1 - y - height, y: x, width: height, height: width }
    : { x: y, y: 1 - x - width, width: height, height: width };
}

export const mirrorFrame = (frame: Frame): Frame => ({ ...frame, x: 1 - frame.x - frame.width });
