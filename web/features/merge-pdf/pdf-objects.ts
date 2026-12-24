import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFString,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib';

// Reads PDF objects without throwing. pdf-lib's own lookups throw on a wrong type, and
// real files often have one somewhere that doesn't matter.

export type MaybeObject = PDFObject | undefined;

/** The object as a dictionary, following a reference. */
export function asDict(context: PDFContext, object: MaybeObject): PDFDict | undefined {
  const value = context.lookup(object);
  return value instanceof PDFDict ? value : undefined;
}

/** The object as an array, following a reference. */
export function asArray(context: PDFContext, object: MaybeObject): PDFArray | undefined {
  const value = context.lookup(object);
  return value instanceof PDFArray ? value : undefined;
}

/** The object as a number, following a reference. */
export function asNumber(context: PDFContext, object: MaybeObject): number | undefined {
  const value = context.lookup(object);
  return value instanceof PDFNumber ? value.asNumber() : undefined;
}

/** One entry of a dictionary that should hold another dictionary. */
export function childDict(dict: PDFDict | undefined, key: string): PDFDict | undefined {
  return dict && asDict(dict.context, dict.get(PDFName.of(key)));
}

/** One entry of a dictionary that should hold a list. Empty when missing. */
export function childItems(dict: PDFDict | undefined, key: string): PDFObject[] {
  return (dict && asArray(dict.context, dict.get(PDFName.of(key)))?.asArray()) ?? [];
}

/** True when the entry is this name, such as `isName(annotation, 'Subtype', 'Link')`. */
export function isName(dict: PDFDict, key: string, name: string): boolean {
  return dict.context.lookup(dict.get(PDFName.of(key))) === PDFName.of(name);
}

/** The bytes of a name or string as text, to compare or use as a key. */
export function textKey(object: MaybeObject): string | undefined {
  const isText =
    object instanceof PDFName || object instanceof PDFString || object instanceof PDFHexString;
  return isText
    ? Array.from(object.asBytes(), (byte) => String.fromCharCode(byte)).join('')
    : undefined;
}
