import {
  PDFArray,
  PDFBool,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFString,
  type PDFContext,
} from 'pdf-lib';
import type { PageCopier } from './page-copier';
import { childDict, childItems } from '@/lib/pdf/pdf-objects';

/**
 * Collects the fillable forms of every file into one, so they still work. Two files can use
 * the same field name, and fields with one name share one value, so later ones are renamed.
 */
export class FormMerger {
  private readonly fields: PDFArray;
  private readonly order: PDFArray;
  private readonly resources: PDFDict;
  private readonly names = new Set<string>();
  private needAppearances = false;

  constructor(private readonly context: PDFContext) {
    this.fields = PDFArray.withContext(context);
    this.order = PDFArray.withContext(context);
    this.resources = PDFDict.withContext(context);
  }

  add(copier: PageCopier) {
    const { context, catalog } = copier.source;
    const form = childDict(catalog, 'AcroForm');
    if (!form) return;

    const refs = childItems(form, 'Fields')
      .map((field) => copier.copy(field))
      .filter((field) => field instanceof PDFRef);
    for (const field of childItems(form, 'CO')) this.order.push(copier.copy(field));
    const resources = childDict(form, 'DR');
    const copiedResources = resources && copier.copy(resources);
    copier.finish();

    for (const ref of refs) {
      const field = this.context.lookup(ref);
      if (!(field instanceof PDFDict)) continue;
      this.rename(field);
      // The look of the text, which fields get from their form unless they set their own.
      for (const key of ['DA', 'Q']) {
        const value = context.lookup(form.get(PDFName.of(key)));
        if (value && !field.has(PDFName.of(key))) field.set(PDFName.of(key), copier.copy(value));
      }
      this.fields.push(ref);
    }
    if (copiedResources instanceof PDFDict) this.addResources(copiedResources);
    if (context.lookup(form.get(PDFName.of('NeedAppearances'))) === PDFBool.True) {
      this.needAppearances = true;
    }
  }

  write(catalog: PDFDict) {
    if (this.fields.size() === 0) return;
    const form = this.context.obj({ Fields: this.fields, DR: this.resources });
    if (this.order.size() > 0) form.set(PDFName.of('CO'), this.order);
    if (this.needAppearances) form.set(PDFName.of('NeedAppearances'), PDFBool.True);
    catalog.set(PDFName.of('AcroForm'), this.context.register(form));
  }

  private rename(field: PDFDict) {
    const title = this.context.lookup(field.get(PDFName.of('T')));
    if (!(title instanceof PDFString || title instanceof PDFHexString)) return;
    const name = title.decodeText();
    let unique = name;
    for (let copy = 2; this.names.has(unique); copy += 1) unique = `${name}_${copy}`;
    this.names.add(unique);
    if (unique !== name) field.set(PDFName.of('T'), PDFHexString.fromText(unique));
  }

  /** Adds fonts and the like by name. The first file wins when two use one name. */
  private addResources(resources: PDFDict) {
    for (const [key, value] of resources.entries()) {
      const added = this.context.lookup(value);
      if (!(added instanceof PDFDict)) continue;
      const kept = childDict(this.resources, key.decodeText());
      if (!kept) {
        this.resources.set(key, added.clone());
        continue;
      }
      for (const [name, item] of added.entries()) if (!kept.has(name)) kept.set(name, item);
    }
  }
}
