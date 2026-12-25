import type { PageChoice } from '@/lib/pdf/copy-pages';

/** One page in the new order. `index` is its place in the file, counted from 0. */
export interface OrganizedPage extends PageChoice {
  id: string;
  turn: number;
}

/** Undefined before the first change. */
export interface OrganizeOptions {
  pages?: readonly OrganizedPage[];
}

export const pagesOf = (options: OrganizeOptions, count: number): readonly OrganizedPage[] =>
  options.pages ??
  Array.from({ length: count }, (_, index) => ({ id: `page-${index}`, index, turn: 0 }));

/** A name for a new page, which no other page has. */
function newId(pages: readonly OrganizedPage[]) {
  let number = pages.length;
  while (pages.some(({ id }) => id === `new-${number}`)) number += 1;
  return `new-${number}`;
}

export const turnPages = (
  pages: readonly OrganizedPage[],
  chosen: ReadonlySet<string>,
  degrees: 90 | -90,
) =>
  // Not limited to 360, so a turn on the screen never spins back.
  pages.map((page) => (chosen.has(page.id) ? { ...page, turn: page.turn + degrees } : page));

export const removePages = (pages: readonly OrganizedPage[], chosen: ReadonlySet<string>) =>
  pages.filter((page) => !chosen.has(page.id));

/** Puts a copy after each chosen page. */
export function repeatPages(pages: readonly OrganizedPage[], chosen: ReadonlySet<string>) {
  const result = [...pages];
  for (const id of chosen) {
    const place = result.findIndex((page) => page.id === id);
    if (place >= 0) result.splice(place + 1, 0, { ...result[place], id: newId(result) });
  }
  return result;
}

/** Adds an empty page after the last chosen one, or at the end, as large as the page before it. */
export function addBlank(pages: readonly OrganizedPage[], chosen: ReadonlySet<string>) {
  const last = pages.findLastIndex((page) => chosen.has(page.id));
  const place = last < 0 ? pages.length : last + 1;
  const { index, turn } = pages[place - 1] ?? { index: 0, turn: 0 };
  return pages.toSpliced(place, 0, { id: newId(pages), index, turn, isBlank: true });
}
