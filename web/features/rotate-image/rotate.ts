type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

export interface RotateSettings {
  /** Degrees to the right. */
  turn: 0 | 90 | 180 | 270;
  mirror: boolean;
}

export function rotatedSize({ width, height }: { width: number; height: number }, turn: number) {
  return turn % 180 === 0 ? { width, height } : { width: height, height: width };
}

/** Draws the picture turned, on a canvas of `rotatedSize`. The mirror image is made first. */
export function paintRotated(
  context: Context,
  picture: ImageBitmap,
  { turn, mirror }: RotateSettings,
) {
  const size = rotatedSize(picture, turn);
  context.translate(size.width / 2, size.height / 2);
  context.rotate((turn * Math.PI) / 180);
  if (mirror) context.scale(-1, 1);
  context.drawImage(picture, -picture.width / 2, -picture.height / 2);
}
