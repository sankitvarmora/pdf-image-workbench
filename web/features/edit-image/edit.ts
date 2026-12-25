import { paintRotated, rotatedSize, type RotateSettings } from '@/features/rotate-image/rotate';
import { fullFrame, mirrorFrame, turnFrame, type Frame } from './crop';
import { applyLook, lookMatrix, noAdjustments, type Adjustments, type FilterName } from './look';

export interface ImageEdits extends RotateSettings {
  /** The part to keep, of the picture after it was turned. */
  crop: Frame;
  /** 1 keeps the pixels of the part as they are, 0.5 makes each side half as long. */
  scale: number;
  filter: FilterName;
  adjustments: Adjustments;
}

export const noEdits: ImageEdits = {
  turn: 0,
  mirror: false,
  crop: fullFrame,
  scale: 1,
  filter: 'none',
  adjustments: noAdjustments,
};

export const isEdited = (edits: ImageEdits) =>
  edits.turn !== 0 ||
  edits.mirror ||
  edits.scale !== 1 ||
  Object.values(edits.crop).join() !== Object.values(fullFrame).join() ||
  lookMatrix(edits.filter, edits.adjustments) !== undefined;

export function turnEdits(edits: ImageEdits, direction: 'left' | 'right'): ImageEdits {
  const turn = ((edits.turn + (direction === 'right' ? 90 : 270)) % 360) as ImageEdits['turn'];
  return { ...edits, turn, crop: turnFrame(edits.crop, direction) };
}

/** Swaps left and right as the person sees them. The mirror image is made before the turn. */
export function mirrorEdits(edits: ImageEdits): ImageEdits {
  return {
    ...edits,
    turn: ((360 - edits.turn) % 360) as ImageEdits['turn'],
    mirror: !edits.mirror,
    crop: mirrorFrame(edits.crop),
  };
}

export interface Size {
  width: number;
  height: number;
}

/** The size of the cropped part, before it's resized. */
export function croppedSize(picture: Size, { turn, crop }: ImageEdits): Size {
  const turned = rotatedSize(picture, turn);
  return {
    width: Math.max(1, Math.round(turned.width * crop.width)),
    height: Math.max(1, Math.round(turned.height * crop.height)),
  };
}

export function editedSize(picture: Size, edits: ImageEdits): Size {
  const { width, height } = croppedSize(picture, edits);
  return {
    width: Math.max(1, Math.round(width * edits.scale)),
    height: Math.max(1, Math.round(height * edits.scale)),
  };
}

/** What both kinds of canvas can do, so the preview and the result are painted the same way. */
type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

/** Paints the edited picture on a canvas of this size. */
export function paintEdits(
  context: Context,
  picture: ImageBitmap,
  edits: ImageEdits,
  { width, height }: Size,
) {
  const turned = rotatedSize(picture, edits.turn);
  context.save();
  context.scale(
    width / (turned.width * edits.crop.width),
    height / (turned.height * edits.crop.height),
  );
  context.translate(-turned.width * edits.crop.x, -turned.height * edits.crop.y);
  paintRotated(context, picture, edits);
  context.restore();

  const matrix = lookMatrix(edits.filter, edits.adjustments);
  if (!matrix) return;
  const pixels = context.getImageData(0, 0, width, height);
  applyLook(pixels.data, matrix);
  context.putImageData(pixels, 0, 0);
}
