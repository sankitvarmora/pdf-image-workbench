import { PDFArray, PDFDict, PDFName, type PDFContext, type PDFObject } from 'pdf-lib';
import type { PageCopier } from './page-copier';
import { childDict, childItems, isName } from '@/lib/pdf/pdf-objects';

const settings = ['Order', 'AS', 'RBGroups', 'Locked'] as const;

/** Keeps each file's layers. Without this list, readers show every hidden layer. */
export class LayerMerger {
  private readonly layers: PDFObject[] = [];
  private readonly hidden: PDFObject[] = [];
  private readonly settings = new Map<string, PDFObject[]>();

  constructor(private readonly context: PDFContext) {}

  add(copier: PageCopier) {
    const properties = childDict(copier.source.catalog, 'OCProperties');
    if (!properties) return;
    const copyAll = (dict: PDFDict | undefined, key: string) =>
      childItems(dict, key).map((item) => copier.copy(item));

    const defaults = childDict(properties, 'D');
    const layers = copyAll(properties, 'OCGs');
    const shown = copyAll(defaults, 'ON');
    this.layers.push(...layers);
    this.hidden.push(
      ...(defaults && isName(defaults, 'BaseState', 'OFF')
        ? layers.filter((layer) => !shown.includes(layer))
        : copyAll(defaults, 'OFF')),
    );
    for (const key of settings) {
      this.settings.set(key, [...(this.settings.get(key) ?? []), ...copyAll(defaults, key)]);
    }
    copier.finish();
  }

  write(catalog: PDFDict) {
    if (this.layers.length === 0) return;
    const defaults = PDFDict.withContext(this.context);
    defaults.set(PDFName.of('OFF'), this.list(this.hidden));
    for (const [key, items] of this.settings) {
      if (items.length > 0) defaults.set(PDFName.of(key), this.list(items));
    }
    catalog.set(
      PDFName.of('OCProperties'),
      this.context.obj({ OCGs: this.list(this.layers), D: defaults }),
    );
  }

  private list(items: PDFObject[]): PDFArray {
    const list = PDFArray.withContext(this.context);
    for (const item of items) list.push(item);
    return list;
  }
}
