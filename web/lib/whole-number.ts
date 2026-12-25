export interface Range {
  min: number;
  max: number;
}

/** What someone typed as a whole number in the range, or undefined. */
export function parseWhole(typed: string, { min, max }: Range): number | undefined {
  const text = typed.trim();
  const value = Number(text);
  return /^\d+$/.test(text) && value >= min && value <= max ? value : undefined;
}
