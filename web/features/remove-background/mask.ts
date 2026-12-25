// The arithmetic around the model that finds the subject. No browser code, so Vitest can test it.

/** The model looks at pictures of this size, and answers with a mask of this size. */
export const modelSize = 320;

const mean = [0.485, 0.456, 0.406];
const spread = [0.229, 0.224, 0.225];

/** The input that the model was trained with. */
export function toInput(pixels: Uint8ClampedArray): Float32Array {
  const count = pixels.length / 4;
  let most = 1;
  for (let i = 0; i < pixels.length; i++) if (i % 4 !== 3 && pixels[i] > most) most = pixels[i];
  const input = new Float32Array(count * 3);
  for (let channel = 0; channel < 3; channel++) {
    for (let i = 0; i < count; i++) {
      input[channel * count + i] =
        (pixels[i * 4 + channel] / most - mean[channel]) / spread[channel];
    }
  }
  return input;
}

/** From the model's answer to how solid each pixel is, from 0 to 1. */
export function toMask(output: Float32Array): Float32Array {
  const count = modelSize * modelSize;
  let least = Infinity;
  let most = -Infinity;
  for (let i = 0; i < count; i++) {
    least = Math.min(least, output[i]);
    most = Math.max(most, output[i]);
  }
  const range = most - least || 1;
  return Float32Array.from({ length: count }, (_, i) => (output[i] - least) / range);
}

/** Makes a small mask larger, smoothly. */
export function enlarge(
  mask: Float32Array,
  size: { width: number; height: number },
  width: number,
  height: number,
): Float32Array {
  const result = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const sourceY = Math.min(
      size.height - 1,
      Math.max(0, ((y + 0.5) * size.height) / height - 0.5),
    );
    const top = Math.floor(sourceY);
    const down = sourceY - top;
    const below = Math.min(size.height - 1, top + 1);
    for (let x = 0; x < width; x++) {
      const sourceX = Math.min(size.width - 1, Math.max(0, ((x + 0.5) * size.width) / width - 0.5));
      const left = Math.floor(sourceX);
      const across = sourceX - left;
      const right = Math.min(size.width - 1, left + 1);
      const a =
        mask[top * size.width + left] * (1 - across) + mask[top * size.width + right] * across;
      const b =
        mask[below * size.width + left] * (1 - across) + mask[below * size.width + right] * across;
      result[y * width + x] = a * (1 - down) + b * down;
    }
  }
  return result;
}

/**
 * Moves the soft edge of the mask onto the real edge in the picture: a guided filter
 * (He, Sun and Tang, 2010). `light` is the brightness of each pixel, from 0 to 1.
 */
export function followEdges(
  mask: Float32Array,
  light: Float32Array,
  width: number,
  height: number,
): Float32Array {
  const radius = Math.max(2, Math.round(Math.max(width, height) / 120));
  const softness = 1e-3;
  const blur = (values: Float32Array) => boxBlur(values, width, height, radius);
  const product = (a: Float32Array, b: Float32Array) => a.map((value, i) => value * b[i]);

  const meanLight = blur(light);
  const meanMask = blur(mask);
  const both = blur(product(light, mask));
  const squares = blur(product(light, light));
  const slope = new Float32Array(mask.length);
  const offset = new Float32Array(mask.length);
  for (let i = 0; i < mask.length; i++) {
    const variance = squares[i] - meanLight[i] * meanLight[i];
    slope[i] = (both[i] - meanLight[i] * meanMask[i]) / (variance + softness);
    offset[i] = meanMask[i] - slope[i] * meanLight[i];
  }
  const meanSlope = blur(slope);
  const meanOffset = blur(offset);
  return mask.map((value, i) => {
    // Only near the edge. Inside and outside, the model is sure.
    const near = meanMask[i];
    if (near < 0.02) return 0;
    if (near > 0.98) return 1;
    const followed = Math.min(1, Math.max(0, meanSlope[i] * light[i] + meanOffset[i]));
    // Takes away the haze that is left on both sides of an edge.
    const mixed = (followed + value) / 2;
    return Math.min(1, Math.max(0, (mixed - 0.1) / 0.8));
  });
}

/** The average around each pixel. As fast for a large radius as for a small one. */
function boxBlur(values: Float32Array, width: number, height: number, radius: number) {
  const across = new Float32Array(values.length);
  for (let y = 0; y < height; y++) {
    blurLine(values, across, y * width, 1, width, radius);
  }
  const result = new Float32Array(values.length);
  for (let x = 0; x < width; x++) blurLine(across, result, x, width, height, radius);
  return result;
}

function blurLine(
  from: Float32Array,
  to: Float32Array,
  start: number,
  step: number,
  length: number,
  radius: number,
) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < Math.min(radius, length); i++) {
    sum += from[start + i * step];
    count += 1;
  }
  for (let i = 0; i < length; i++) {
    if (i + radius < length) {
      sum += from[start + (i + radius) * step];
      count += 1;
    }
    if (i - radius - 1 >= 0) {
      sum -= from[start + (i - radius - 1) * step];
      count -= 1;
    }
    to[start + i * step] = sum / count;
  }
}
