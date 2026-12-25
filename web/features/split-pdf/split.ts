import { swapExtension } from '@/lib/file-name';
import { copyPages } from '@/lib/pdf/copy-pages';
import { pagesIn, type PageRange } from '@/lib/pdf/page-ranges';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import { zipFiles } from '@/lib/zip';

export type SplitSettings =
  | { by: 'every'; pages: number }
  /** `together` puts all of them in one PDF. */
  | { by: 'ranges'; ranges: readonly PageRange[]; together: boolean };

/** Which pages go in each new file, counted from 0. */
export function groupPages(pageCount: number, settings: SplitSettings): number[][] {
  if (settings.by === 'ranges') {
    const groups = settings.ranges.map(pagesIn);
    return settings.together ? [groups.flat()] : groups;
  }
  const groups: number[][] = [];
  for (let first = 1; first <= pageCount; first += settings.pages) {
    groups.push(pagesIn([first, Math.min(first + settings.pages - 1, pageCount)]));
  }
  return groups;
}

/** Such as "-page-3" or "-pages-3-5". */
export function groupEnding(pages: readonly number[]): string {
  if (pages.length === 1) return `-page-${pages[0] + 1}`;
  const isRow = pages.every((page, index) => page === pages[0] + index);
  return isRow ? `-pages-${pages[0] + 1}-${pages[0] + pages.length}` : '-pages';
}

export async function splitFile(
  file: File,
  settings: SplitSettings,
  onProgress: ToolJob['onProgress'],
): Promise<File> {
  onProgress({ step: 0, percent: 0 });
  try {
    const source = await openPdf(await readBytes(file));
    const groups = groupPages(source.pages.length, settings);
    const results: File[] = [];
    for (const [index, pages] of groups.entries()) {
      const pdf = await copyPages(
        source,
        pages.map((page) => ({ index: page })),
      );
      const name = swapExtension(file.name, 'pdf', groupEnding(pages));
      results.push(new File([pdf], name, { type: 'application/pdf' }));
      onProgress({ percent: ((index + 1) / groups.length) * 100 });
    }
    return results.length === 1
      ? results[0]
      : await zipFiles(results, swapExtension(file.name, 'zip', '-split'));
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(
      isOutOfMemory(error)
        ? 'This file is too big for this device. Try a smaller one, or use a computer.'
        : "This file is damaged and can't be used. Choose another file.",
    );
  }
}
