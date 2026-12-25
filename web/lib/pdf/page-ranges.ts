/** The first and the last page, counted from 1. */
export type PageRange = readonly [first: number, last: number];

/**
 * Reads what someone typed, such as "1-3, 5". Undefined when it isn't a list of pages, or has
 * a page that the file doesn't have.
 */
export function parseRanges(typed: string, pageCount = Infinity): PageRange[] | undefined {
  const parts = typed
    .split(/[,;\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
  const ranges: PageRange[] = [];
  for (const part of parts) {
    // Phones often type a long dash.
    const match = /^(\d+)(?:\s*[-–—]\s*(\d+))?$/.exec(part);
    if (!match) return undefined;
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || last < first || last > pageCount) return undefined;
    ranges.push([first, last]);
  }
  return ranges.length > 0 ? ranges : undefined;
}

/** All pages of a range, counted from 0. */
export const pagesIn = ([first, last]: PageRange): number[] =>
  Array.from({ length: last - first + 1 }, (_, index) => first - 1 + index);

/** What to say under a field for pages. */
export function rangeHint(pageCount: number | undefined): string {
  return pageCount === undefined || pageCount < 2
    ? 'Type pages such as 1-3, 5.'
    : `Type pages from 1 to ${pageCount}, such as 1-3, 5.`;
}
