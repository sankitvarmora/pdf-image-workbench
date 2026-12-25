// Draws on top of a page of an opened PDF. Everything that was there stays as it was.

import { PDFArray, PDFDict, PDFName, type PDFContext, type PDFObject, type PDFRef } from 'pdf-lib';
import { asDict, asNumber } from './pdf-objects';
import { visibleBox, type Box, type SourcePage } from './source-pdf';

type Kind = 'Font' | 'XObject' | 'ExtGState';

/**
 * `write` returns PDF commands. They count in points from the bottom left of the page as it's
 * shown, and `size` is how large it's shown.
 */
export async function drawOnPage(
  context: PDFContext,
  { ref, entries }: SourcePage,
  write: (resources: PageResources, size: { width: number; height: number }) => Promise<string>,
) {
  const page = context.lookup(ref);
  if (!(page instanceof PDFDict)) throw new Error('No page');
  const get = (key: string) => entries.get(PDFName.of(key));
  const box = visibleBox(context, (key) => entries.get(key));
  const turn = asNumber(context, get('Rotate')) ?? 0;
  const unit = asNumber(context, get('UserUnit')) ?? 1;

  const resources = new PageResources(context, get('Resources'));
  const { matrix, width, height } = pageSpace(box, turn, unit);
  const commands = await write(resources, { width, height });
  const drawing = `Q q ${numbers(matrix)} cm ${commands}\nQ`;
  const old = context.lookup(get('Contents'));
  const streams = old instanceof PDFArray ? old.asArray() : old ? [get('Contents')] : [];
  page.set(
    PDFName.of('Contents'),
    context.obj([
      // Whatever the page changed, such as its scale, ends before our part.
      context.register(context.flateStream('q\n')),
      ...streams.filter((item): item is PDFObject => item !== undefined),
      context.register(context.flateStream(`\n${drawing}`)),
    ]),
  );
  page.set(PDFName.of('Resources'), resources.dict);
}

/** The names a page's content uses, copied, because other pages can share the list. */
export class PageResources {
  readonly dict: PDFDict;

  constructor(
    private readonly context: PDFContext,
    old: PDFObject | undefined,
  ) {
    this.dict = asDict(context, old)?.clone(context) ?? context.obj({});
  }

  /** Gives it a name that the page doesn't have. */
  add(kind: Kind, ref: PDFRef): string {
    const key = PDFName.of(kind);
    let list = this.own.get(kind);
    if (!list) {
      list = asDict(this.context, this.dict.get(key))?.clone(this.context) ?? this.context.obj({});
      this.own.set(kind, list);
      this.dict.set(key, list);
    }
    for (const [name, value] of list.entries()) {
      if (value === ref && name.asString().startsWith('/Added')) return name.asString();
    }
    let count = 1;
    while (list.has(PDFName.of(`Added${count}`))) count += 1;
    list.set(PDFName.of(`Added${count}`), ref);
    return `/Added${count}`;
  }

  private readonly own = new Map<Kind, PDFDict>();
}

/**
 * From places on the page as it's shown, counted from the bottom left, to places in the file.
 * `width` and `height` are as shown.
 */
export function pageSpace({ x, y, width, height }: Box, rotate: number, unit = 1) {
  const upright = { width: width * unit, height: height * unit };
  const onSide = { width: upright.height, height: upright.width };
  const turn = ((rotate % 360) + 360) % 360;
  const u = 1 / unit;
  switch (turn) {
    case 90:
      return { matrix: [0, u, -u, 0, x + width, y], ...onSide };
    case 180:
      return { matrix: [-u, 0, 0, -u, x + width, y + height], ...upright };
    case 270:
      return { matrix: [0, -u, u, 0, x, y + height], ...onSide };
    default:
      return { matrix: [u, 0, 0, u, x, y], ...upright };
  }
}

export const number = (value: number) => String(+value.toFixed(3));
export const numbers = (values: readonly number[]) => values.map(number).join(' ');
