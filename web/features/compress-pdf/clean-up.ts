import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFName,
  PDFNull,
  PDFRawStream,
  PDFRef,
  PDFStream,
  type PDFContext,
  type PDFObject,
} from 'pdf-lib';
import { removeActive } from '@/lib/pdf/active-content';
import { asArray, isName } from '@/lib/pdf/pdf-objects';
import { isOutOfMemory } from '@/lib/pdf/read-bytes';

const filterKey = PDFName.of('Filter');
const parametersKey = PDFName.of('DecodeParms');
const flate = PDFName.of('FlateDecode');
const textFilters: (PDFObject | undefined)[] = ['ASCII85Decode', 'ASCIIHexDecode'].map((name) =>
  PDFName.of(name),
);
/** Private data of the program that made the file. No reader shows it. */
const privateKey = PDFName.of('PieceInfo');
const thumbnailKey = PDFName.of('Thumb');

/**
 * Deletes scripts, and everything that nothing in the document uses, such as older versions of
 * a page.
 */
export function removeUnused(context: PDFContext) {
  for (const [, object] of context.enumerateIndirectObjects()) {
    removeActive(object instanceof PDFStream ? object.dict : object);
  }
  const used = new Set<PDFRef>();
  // A list, not recursion: objects can form very long chains.
  const waiting: (PDFObject | undefined)[] = [context.trailerInfo.Root, context.trailerInfo.Info];
  while (waiting.length > 0) {
    const object = waiting.pop();
    if (object instanceof PDFRef) {
      if (used.has(object)) continue;
      used.add(object);
      waiting.push(context.lookup(object));
    } else if (object instanceof PDFArray) {
      for (const item of object.asArray()) waiting.push(item);
    } else if (object instanceof PDFDict) {
      object.delete(privateKey);
      if (isName(object, 'Type', 'Page')) object.delete(thumbnailKey);
      for (const [, value] of object.entries()) waiting.push(value);
    } else if (object instanceof PDFStream) {
      waiting.push(object.dict);
    }
  }
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!used.has(ref)) context.delete(ref);
  }
}

/** Stores streams in the smallest way that loses nothing. */
export async function packStreams(context: PDFContext) {
  for (const [ref, stream] of context.enumerateIndirectObjects()) {
    if (!(stream instanceof PDFRawStream)) continue;
    const unwrapped = unwrap(stream);
    const packed = unwrapped.dict.has(filterKey) ? undefined : await deflate(unwrapped.contents);
    if (packed && packed.length + 40 < unwrapped.contents.length) {
      unwrapped.dict.set(filterKey, flate);
      context.assign(ref, PDFRawStream.of(unwrapped.dict, packed));
    } else if (unwrapped !== stream) {
      context.assign(ref, unwrapped);
    }
  }
}

/**
 * Takes off filters that sit around another one. Some programs write pictures as text, which
 * makes them a quarter larger.
 */
function unwrap(stream: PDFRawStream): PDFRawStream {
  const { context } = stream.dict;
  const filters = (asArray(context, stream.dict.get(filterKey))?.asArray() ?? []).map((item) =>
    context.lookup(item),
  );
  const parameters = context.lookup(stream.dict.get(parametersKey));
  const settings = parameters instanceof PDFArray ? parameters.asArray() : [];
  const isOuter = (index: number) =>
    textFilters.includes(filters[index]) ||
    (filters[index] === flate && index + 1 < filters.length);

  let { contents } = stream;
  let count = 0;
  while (isOuter(count) && !(context.lookup(settings[count]) instanceof PDFDict)) {
    const filter = filters[count];
    if (!filter) break;
    const outer = context.obj({});
    outer.set(filterKey, filter);
    try {
      contents = decodePDFRawStream(PDFRawStream.of(outer, contents)).decode();
    } catch (error) {
      if (isOutOfMemory(error)) throw error;
      return stream;
    }
    count += 1;
  }
  if (count === 0) return stream;

  const dict = stream.dict.clone(context);
  const setRest = (key: PDFName, rest: (PDFObject | undefined)[]) => {
    if (rest.length === 0) dict.delete(key);
    else dict.set(key, context.obj(rest.map((item) => item ?? PDFNull)));
  };
  setRest(filterKey, filters.slice(count));
  setRest(parametersKey, settings.slice(count));
  return PDFRawStream.of(dict, contents);
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const packed = new Blob([bytes as Uint8Array<ArrayBuffer>])
    .stream()
    .pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}
