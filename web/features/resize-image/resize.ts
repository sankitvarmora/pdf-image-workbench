export type ResizeSettings =
  | {
      by: 'pixels';
      /** One can be missing. It then follows from the shape of the picture. */
      width?: number;
      height?: number;
      /** Fit inside the width and height. Without it, the picture is stretched to both. */
      keepShape: boolean;
    }
  | { by: 'percent'; percent: number };

export interface Size {
  width: number;
  height: number;
}

/** The new size of a picture, at least 1 by 1. */
export function resizedSize(original: Size, settings: ResizeSettings): Size {
  const scaled = (scale: number) => ({
    width: Math.max(1, Math.round(original.width * scale)),
    height: Math.max(1, Math.round(original.height * scale)),
  });
  if (settings.by === 'percent') return scaled(settings.percent / 100);

  const { width, height, keepShape } = settings;
  if (width && height && !keepShape) return { width, height };
  const size = scaled(
    Math.min(
      width ? width / original.width : Infinity,
      height ? height / original.height : Infinity,
    ),
  );
  return size;
}
