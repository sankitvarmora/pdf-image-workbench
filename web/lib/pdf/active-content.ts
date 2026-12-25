import { PDFArray, PDFDict, PDFName, type PDFObject } from 'pdf-lib';
import { asArray, asDict, childItems, isName } from './pdf-objects';

// A PDF can run scripts and start programs, some of them as soon as it opens. The files we make
// leave those out. Fillable forms keep their scripts, which add up totals and check dates.

/** Starts a program, or fills the form from a file on the computer. */
const forbidden = ['Launch', 'ImportData'];
/** Events of a field that happen without the person touching it, such as when its page opens. */
const automaticEvents = ['PO', 'PC', 'PV', 'PI'].map((key) => PDFName.of(key));

const key = {
  additionalActions: PDFName.of('AA'),
  action: PDFName.of('A'),
  openAction: PDFName.of('OpenAction'),
  next: PDFName.of('Next'),
  script: PDFName.of('JS'),
  scripts: PDFName.of('JavaScript'),
};

/** True for an entry that must not get into a file we make. */
export function isActive(dict: PDFDict, name: PDFName, value: PDFObject): boolean {
  const { context } = dict;
  // A font can have these names too, but it has a type.
  const isTyped = asDict(context, value)?.has(PDFName.of('Type')) ?? true;
  if (name === key.additionalActions) return !isTyped && !isField(dict);
  // The scripts of the whole document, which run when it opens. Fields may use them.
  if (name === key.scripts) return !isTyped && !hasFields(dict);
  // A video can also have a script.
  if (name === key.script) return isName(dict, 'S', 'Rendition');

  const isNext = name === key.next;
  // Everything else that holds an action holds one. `Next` may also hold a list.
  const actions = (isNext && asArray(context, value)?.asArray()) || [value];
  return actions.some((item) => {
    const action = asDict(context, item);
    // A font or a picture can have any of these names too, but only an action has a type in `S`.
    if (!action?.has(PDFName.of('S'))) return false;
    if (automaticEvents.includes(name)) return true;
    if (forbidden.some((type) => isName(action, 'S', type))) return true;
    if (!isName(action, 'S', 'JavaScript')) return false;
    if (isNext) return !isName(dict, 'S', 'JavaScript');
    return name === key.openAction || (name === key.action && !isField(dict));
  });
}

/** Takes active content out of one object and everything that is directly in it. */
export function removeActive(object: PDFObject) {
  if (object instanceof PDFArray) {
    object.asArray().forEach(removeActive);
  } else if (object instanceof PDFDict) {
    for (const [name, value] of object.entries()) {
      if (isActive(object, name, value)) object.delete(name);
      else removeActive(value);
    }
  }
}

function isField(dict: PDFDict): boolean {
  if (isName(dict, 'Type', 'Page') || isName(dict, 'Type', 'Catalog')) return false;
  return isName(dict, 'Subtype', 'Widget') || dict.has(PDFName.of('FT'));
}

function hasFields({ context }: PDFDict): boolean {
  const catalog = asDict(context, context.trailerInfo.Root);
  return childItems(asDict(context, catalog?.get(PDFName.of('AcroForm'))), 'Fields').length > 0;
}
