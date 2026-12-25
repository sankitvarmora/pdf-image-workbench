import { PDFDict, PDFName, PDFNumber, PDFString, type PDFContext, type PDFRef } from 'pdf-lib';
import type { PageCopier } from './page-copier';
import { asNumber, childDict, isName } from '@/lib/pdf/pdf-objects';

interface Bookmark {
  /** Everything except the links to other bookmarks. */
  dict: PDFDict;
  open: boolean;
  children: Bookmark[];
}

const maxDepth = 64;
// Bookmarks can also run scripts or open other files. Those are left out.
const safeActions = ['GoTo', 'URI', 'Named'];

/** Copies a file's bookmarks. Add them to the new file with `writeBookmarks`. */
export function copyBookmarks(copier: PageCopier): Bookmark[] {
  const { source } = copier;
  // Broken files can have bookmarks that lead back to themselves.
  const seen = new Set<PDFDict>();

  function copyLevel(parent: PDFDict | undefined, depth: number): Bookmark[] {
    const result: Bookmark[] = [];
    if (depth > maxDepth) return result;
    let item = childDict(parent, 'First');
    while (item && !seen.has(item)) {
      seen.add(item);
      result.push({
        dict: copyItem(item),
        open: (asNumber(source.context, item.get(PDFName.of('Count'))) ?? 0) > 0,
        children: copyLevel(item, depth + 1),
      });
      item = childDict(item, 'Next');
    }
    return result;
  }

  function copyItem(item: PDFDict): PDFDict {
    const kept = PDFDict.withContext(source.context);
    for (const key of ['Title', 'Dest', 'C', 'F']) {
      const value = item.get(PDFName.of(key));
      if (value) kept.set(PDFName.of(key), value);
    }
    const action = childDict(item, 'A');
    if (action && safeActions.some((type) => isName(action, 'S', type))) {
      const single = action.clone();
      single.delete(PDFName.of('Next'));
      kept.set(PDFName.of('A'), single);
    }
    const dict = copier.copy(kept) as PDFDict;
    if (!dict.has(PDFName.of('Title'))) dict.set(PDFName.of('Title'), PDFString.of('Untitled'));
    return dict;
  }

  return copyLevel(childDict(source.catalog, 'Outlines'), 0);
}

export function writeBookmarks(context: PDFContext, catalog: PDFDict, bookmarks: Bookmark[]) {
  if (bookmarks.length === 0) return;
  const root = context.obj({ Type: 'Outlines' });
  const rootRef = context.register(root);
  root.set(PDFName.of('Count'), PDFNumber.of(linkLevel(context, root, rootRef, bookmarks)));
  catalog.set(PDFName.of('Outlines'), rootRef);
}

/** Links bookmarks to their parent and each other. Returns how many show when it's open. */
function linkLevel(
  context: PDFContext,
  parent: PDFDict,
  parentRef: PDFRef,
  bookmarks: Bookmark[],
): number {
  const refs = bookmarks.map(({ dict }) => context.register(dict));
  parent.set(PDFName.of('First'), refs[0]);
  parent.set(PDFName.of('Last'), refs[refs.length - 1]);
  let visible = 0;
  bookmarks.forEach(({ dict, open, children }, index) => {
    dict.set(PDFName.of('Parent'), parentRef);
    if (index > 0) dict.set(PDFName.of('Prev'), refs[index - 1]);
    if (index < refs.length - 1) dict.set(PDFName.of('Next'), refs[index + 1]);
    visible += 1;
    if (children.length > 0) {
      const inside = linkLevel(context, dict, refs[index], children);
      // A minus sign means the bookmark is closed.
      dict.set(PDFName.of('Count'), PDFNumber.of(open ? inside : -inside));
      if (open) visible += inside;
    }
  });
  return visible;
}
