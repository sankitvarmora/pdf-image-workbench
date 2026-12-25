/** Each goes from -100 to 100. 0 changes nothing. */
export interface Adjustments {
  brightness: number;
  contrast: number;
  color: number;
  warmth: number;
}

export const noAdjustments: Adjustments = { brightness: 0, contrast: 0, color: 0, warmth: 0 };

export type FilterName = 'none' | 'vivid' | 'warm' | 'cool' | 'faded' | 'gray' | 'old';

const filters: Record<FilterName, Partial<Adjustments> & { sepia?: number }> = {
  none: {},
  vivid: { color: 40, contrast: 18 },
  warm: { warmth: 35, color: 10 },
  cool: { warmth: -35 },
  faded: { contrast: -30, brightness: 12, color: -25 },
  gray: { color: -100 },
  old: { sepia: 0.85, contrast: -10 },
};

/** Rows for red, green and blue: shares of the old red, green and blue, and a value to add. */
type Matrix = readonly (readonly [number, number, number, number])[];

const luma = [0.2126, 0.7152, 0.0722] as const;
const identity: Matrix = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
];

/** `second` after `first`, as one matrix. */
function combine(first: Matrix, second: Matrix): Matrix {
  return second.map(([r, g, b, add]) => {
    const at = (column: number) =>
      r * first[0][column] + g * first[1][column] + b * first[2][column];
    return [at(0), at(1), at(2), at(3) + add] as const;
  });
}

const scale = (red: number, green: number, blue: number, add = 0): Matrix => [
  [red, 0, 0, add],
  [0, green, 0, add],
  [0, 0, blue, add],
];

/** 1 keeps the colors, 0 makes them gray. */
function saturate(amount: number): Matrix {
  const [r, g, b] = luma.map((share) => share * (1 - amount));
  return [
    [r + amount, g, b, 0],
    [r, g + amount, b, 0],
    [r, g, b + amount, 0],
  ];
}

function adjust({ brightness = 0, contrast = 0, color = 0, warmth = 0 }: Partial<Adjustments>) {
  const strength = contrast >= 0 ? 1 + contrast / 60 : 1 + contrast / 125;
  return [
    saturate(color >= 0 ? 1 + color / 70 : 1 + color / 100),
    scale(1 + warmth / 400, 1, 1 - warmth / 400),
    // Contrast moves away from the middle gray, not from black.
    scale(strength, strength, strength, 127.5 * (1 - strength)),
    scale(1, 1, 1, brightness * 0.9),
  ].reduce(combine);
}

/** The filter and the adjustments as one step. Undefined when they change nothing. */
export function lookMatrix(filter: FilterName, adjustments: Adjustments): Matrix | undefined {
  if (filter === 'none' && Object.values(adjustments).every((value) => value === 0)) {
    return undefined;
  }
  const { sepia = 0, ...settings } = filters[filter];
  const mix = (r: number, g: number, b: number, own: number) =>
    [r, g, b].map((value, index) => value * sepia + (index === own ? 1 - sepia : 0));
  const old: Matrix = [
    [0.393, 0.769, 0.189],
    [0.349, 0.686, 0.168],
    [0.272, 0.534, 0.131],
  ].map(([r, g, b], own) => {
    const row = mix(r, g, b, own);
    return [row[0], row[1], row[2], 0] as const;
  });
  return [sepia > 0 ? old : identity, adjust(settings), adjust(adjustments)].reduce(combine);
}

/** Changes the pixels in place. They are red, green, blue and alpha, one after another. */
export function applyLook(pixels: Uint8ClampedArray, matrix: Matrix) {
  const [[rr, rg, rb, ra], [gr, gg, gb, ga], [br, bg, bb, ba]] = matrix;
  for (let at = 0; at < pixels.length; at += 4) {
    const r = pixels[at];
    const g = pixels[at + 1];
    const b = pixels[at + 2];
    // The array rounds, and keeps values from 0 to 255.
    pixels[at] = r * rr + g * rg + b * rb + ra;
    pixels[at + 1] = r * gr + g * gg + b * gb + ga;
    pixels[at + 2] = r * br + g * bg + b * bb + ba;
  }
}
