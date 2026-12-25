export type ImagePreset = 'recommended' | 'better' | 'smallest';
export type ImageGoal = { preset: ImagePreset } | { maxBytes: number };

/** Writes the picture. `quality` goes from 0 to 1, and `scale` is the share of each side. */
export type EncodePicture = (quality: number, scale: number) => Promise<Blob>;

export const presetQuality: Record<ImagePreset, number> = {
  better: 0.85,
  recommended: 0.72,
  smallest: 0.45,
};
const lowest = 0.35;
const highest = 0.92;
/** Each one halves the step, so the result is within about 0.02 of the best quality. */
const passes = 5;
const maxShrinks = 8;

/**
 * Finds the best quality that fits. Only when the lowest one is still too large, the picture
 * gets fewer pixels. Returns the smallest try if nothing fits.
 */
export async function fitUnder(
  maxBytes: number,
  encode: EncodePicture,
): Promise<{ blob: Blob; scale: number }> {
  let scale = 1;
  let blob = await encode(lowest, scale);
  for (let shrink = 0; blob.size > maxBytes && shrink < maxShrinks; shrink += 1) {
    // The size of a file follows its number of pixels, so this lands close in one or two steps.
    scale *= Math.min(0.9, Math.sqrt(maxBytes / blob.size) * 0.97);
    blob = await encode(lowest, scale);
  }
  if (blob.size > maxBytes) return { blob, scale };

  let low = lowest;
  let high = highest;
  for (let pass = 0; pass < passes; pass += 1) {
    const quality = (low + high) / 2;
    const attempt = await encode(quality, scale);
    if (attempt.size > maxBytes) {
      high = quality;
    } else {
      low = quality;
      if (attempt.size >= blob.size) blob = attempt;
    }
  }
  return { blob, scale };
}

/** A PNG has no quality, only fewer colors. Undefined keeps all of them. */
export function pngColors(quality: number): number | undefined {
  if (quality >= presetQuality.better) return undefined;
  if (quality >= presetQuality.recommended) return 256;
  if (quality >= 0.55) return 128;
  return quality >= presetQuality.smallest ? 64 : 32;
}
