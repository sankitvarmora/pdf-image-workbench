import {
  PDFCrossRefStream,
  PDFObjectStream,
  PDFStream,
  type PDFContext,
  type PDFObject,
  type PDFRef,
} from 'pdf-lib';

/** How much to collect before handing it to the browser. */
const chunkSize = 8 * 1024 * 1024;
const objectsPerStream = 100;

/**
 * Writes a PDF in pieces. pdf-lib's `save` needs every picture and font in memory, and then
 * room for the whole file again. This writes them after each input file and lets them go. The
 * pieces are Blobs, which the browser can move to disk when memory is short.
 */
export class PdfWriter {
  private readonly pieces: Blob[] = [];
  private chunk: Uint8Array<ArrayBuffer>[] = [];
  private chunkLength = 0;
  private length = 0;
  private readonly offsets = new Map<PDFRef, number>();

  /** `keepStreams` leaves the document as it was, to find out how large a file would be. */
  constructor(
    private readonly context: PDFContext,
    private readonly keepStreams = false,
  ) {
    // The second line tells other programs that the file isn't text.
    this.addText('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n\n');
  }

  /**
   * Writes every stream (pictures, fonts, page content) and removes it from the document, so
   * nothing may change or read one after this. The small objects stay until `finish`.
   */
  flushStreams() {
    for (const [ref, object] of this.context.enumerateIndirectObjects()) {
      if (!(object instanceof PDFStream)) continue;
      this.addStream(ref, object);
      if (!this.keepStreams) this.context.delete(ref);
    }
    // The contents can belong to the input file, so copy them before it goes.
    this.endChunk();
  }

  /** Writes the rest and returns the file. */
  finish(): Blob {
    this.flushStreams();
    const { context } = this;
    const objects: [PDFRef, PDFObject][] = [];
    for (const [ref, object] of context.enumerateIndirectObjects()) {
      if (object instanceof PDFStream) continue;
      // Only objects of the first generation may go into an object stream.
      if (ref.generationNumber === 0) objects.push([ref, object]);
      else this.addObject(ref, object);
    }
    const places = new Map<PDFRef, { container: PDFRef; index: number }>();
    for (let start = 0; start < objects.length; start += objectsPerStream) {
      const group = objects.slice(start, start + objectsPerStream);
      const container = context.nextRef();
      group.forEach(([ref], index) => places.set(ref, { container, index }));
      this.addStream(container, PDFObjectStream.withContextAndObjects(context, group));
    }

    const tableRef = context.nextRef();
    const { Root, Info } = context.trailerInfo;
    const table = PDFCrossRefStream.create(
      context.obj({ Size: context.largestObjectNumber + 1, Root, Info }),
    );
    const start = this.length;
    this.offsets.set(tableRef, start);
    const refs = [...this.offsets.keys(), ...places.keys()];
    for (const ref of refs.sort((a, b) => a.objectNumber - b.objectNumber)) {
      const place = places.get(ref);
      if (place) table.addCompressedEntry(ref, place.container, place.index);
      else table.addUncompressedEntry(ref, this.offsets.get(ref) ?? 0);
    }
    this.addStream(tableRef, table);
    this.addText(`startxref\n${start}\n%%EOF\n`);
    this.endChunk();
    return new Blob(this.pieces, { type: 'application/pdf' });
  }

  private addStream(ref: PDFRef, stream: PDFStream) {
    this.offsets.set(ref, this.length);
    // Sets the length, and the filter for streams that pdf-lib compresses.
    stream.updateDict();
    this.addText(`${ref.objectNumber} ${ref.generationNumber} obj\n`);
    this.add(toBytes(stream.dict));
    this.addText('\nstream\n');
    this.add(stream.getContents() as Uint8Array<ArrayBuffer>);
    this.addText('\nendstream\nendobj\n\n');
  }

  private addObject(ref: PDFRef, object: PDFObject) {
    this.offsets.set(ref, this.length);
    this.addText(`${ref.objectNumber} ${ref.generationNumber} obj\n`);
    this.add(toBytes(object));
    this.addText('\nendobj\n\n');
  }

  private addText(text: string) {
    this.add(Uint8Array.from(text, (character) => character.charCodeAt(0)));
  }

  private add(bytes: Uint8Array<ArrayBuffer>) {
    this.chunk.push(bytes);
    this.chunkLength += bytes.length;
    this.length += bytes.length;
    if (this.chunkLength >= chunkSize) this.endChunk();
  }

  private endChunk() {
    if (this.chunkLength > 0) this.pieces.push(new Blob(this.chunk));
    this.chunk = [];
    this.chunkLength = 0;
  }
}

function toBytes(object: PDFObject): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(object.sizeInBytes());
  object.copyBytesInto(bytes, 0);
  return bytes;
}
