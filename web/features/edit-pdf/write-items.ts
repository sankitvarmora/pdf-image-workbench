import {
  JpegEmbedder,
  PngEmbedder,
  StandardFontEmbedder,
  StandardFonts,
  type PDFContext,
  type PDFRef,
} from 'pdf-lib';
import { removeUnused } from '@/features/compress-pdf/clean-up';
import { swapExtension } from '@/lib/file-name';
import { drawOnPage, number, numbers, type PageResources } from '@/lib/pdf/draw-on-page';
import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import {
  baseline,
  itemPath,
  lineHeight,
  type Command,
  type PageItem,
  type TextItem,
} from './items';

/** Makes a PNG of a text that a PDF's own font can't write, such as Hindi. */
export type DrawText = (item: TextItem) => Promise<Uint8Array>;

/** Writes the items on their pages. Everything that was there stays as it was. */
export async function writeItems(
  file: File,
  items: readonly PageItem[],
  ending: string,
  drawText: DrawText,
  onProgress: ToolJob['onProgress'],
): Promise<File> {
  onProgress({ step: 0, percent: 0 });
  try {
    const { context, pages } = await openPdf(await readBytes(file));
    const things = new SharedThings(context, drawText);
    const used = [...new Set(items.map((item) => item.page))];
    for (const [index, pageNumber] of used.entries()) {
      await drawOnPage(context, pages[pageNumber], async (resources, { height }) => {
        const parts: string[] = [];
        for (const item of items) {
          if (item.page === pageNumber) parts.push(await writeItem(item, things, resources));
        }
        // Items count from the top, and a PDF from the bottom.
        return `1 0 0 1 0 ${number(height)} cm\n${parts.join('\n')}`;
      });
      onProgress({ percent: ((index + 1) / used.length) * 90 });
    }
    removeUnused(context);
    const pdf = new PdfWriter(context).finish();
    return new File([pdf], swapExtension(file.name, 'pdf', ending), { type: 'application/pdf' });
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(
      isOutOfMemory(error)
        ? 'This file is too big for this device. Try a smaller one, or use a computer.'
        : "This file is damaged and can't be used. Choose another file.",
    );
  }
}

/** The font and pictures that several items use. Each goes into the file once. */
class SharedThings {
  readonly font = StandardFontEmbedder.for(
    // The same names in another enum, which pdf-lib doesn't export.
    StandardFonts.Helvetica as unknown as Parameters<typeof StandardFontEmbedder.for>[0],
  );
  private fontRef?: Promise<PDFRef>;
  private marker?: PDFRef;
  private readonly pictures = new Map<Blob, Promise<PDFRef>>();

  constructor(
    private readonly context: PDFContext,
    private readonly drawText: DrawText,
  ) {}

  embedFont() {
    return (this.fontRef ??= Promise.resolve(this.font.embedIntoContext(this.context)));
  }

  /** Lets the text under a highlight show through. */
  embedMarker() {
    return (this.marker ??= this.context.register(
      this.context.obj({ Type: 'ExtGState', BM: 'Multiply' }),
    ));
  }

  embedPicture(picture: Blob) {
    let ref = this.pictures.get(picture);
    if (!ref) {
      ref = picture.arrayBuffer().then((buffer) => this.embedBytes(new Uint8Array(buffer)));
      this.pictures.set(picture, ref);
    }
    return ref;
  }

  async embedText(item: TextItem) {
    return this.embedBytes(await this.drawText(item));
  }

  private async embedBytes(bytes: Uint8Array): Promise<PDFRef> {
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    const embedder = isJpeg ? await JpegEmbedder.for(bytes) : await PngEmbedder.for(bytes);
    return embedder.embedIntoContext(this.context);
  }
}

/** The PDF commands that draw an item. */
async function writeItem(
  item: PageItem,
  things: SharedThings,
  resources: PageResources,
): Promise<string> {
  const { x, y, width, height } = item;
  switch (item.type) {
    case 'text':
      if (isPlain(item.text, things.font)) {
        const name = resources.add('Font', await things.embedFont());
        const lines = item.text.split('\n').map((line, index) => {
          const down = y + (index * lineHeight + baseline) * item.size;
          return `1 0 0 1 ${number(x)} ${number(-down)} Tm ${things.font.encodeText(line)} Tj`;
        });
        return `q BT ${color(item.color)} rg ${name} ${number(item.size)} Tf\n${lines.join('\n')}\nET Q`;
      }
      return picture(resources.add('XObject', await things.embedText(item)), item);
    case 'marker': {
      const name = resources.add('ExtGState', things.embedMarker());
      return `q ${name} gs ${color(item.color)} rg ${numbers([x, -y - height, width, height])} re f Q`;
    }
    case 'picture':
      return picture(resources.add('XObject', await things.embedPicture(item.picture)), item);
    default: {
      const joins = item.type === 'shape' && item.shape === 'rectangle' ? '0 J 0 j' : '1 J 1 j';
      const path = itemPath(item).map((command) => writeCommand(command, x, y));
      return `q ${color(item.color)} RG ${number(item.thickness)} w ${joins}\n${path.join('\n')}\nS Q`;
    }
  }
}

const picture = (name: string, { x, y, width, height }: PageItem) =>
  `q ${numbers([width, 0, 0, height, x, -y - height])} cm ${name} Do Q`;

function writeCommand([name, ...values]: Command, x: number, y: number): string {
  const moved = values.map((value, index) => (index % 2 === 0 ? x + value : -y - value));
  return `${numbers(moved)} ${{ M: 'm', L: 'l', C: 'c' }[name]}`;
}

/** True when the fonts that every reader has can write it. */
function isPlain(text: string, font: StandardFontEmbedder): boolean {
  try {
    text.split('\n').forEach((line) => font.encodeText(line));
    return true;
  } catch {
    return false;
  }
}

/** "#ff0000" as "1 0 0". */
const color = (hex: string) =>
  numbers([1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255));
