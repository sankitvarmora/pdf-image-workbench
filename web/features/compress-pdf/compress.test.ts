import {
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFString,
  type PDFContext,
} from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { compressFile, type CompressGoal } from './compress';
import { readJpeg } from '@/lib/pdf/jpeg';
import { readCommands } from './picture-sizes';
import { undoPngFilter, type EncodeJpeg } from './pictures';

const name = PDFName.of;
const bytes = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));

/** A JPEG as far as `readJpeg` looks, with bytes that can't be packed any further. */
function fakeJpeg(width: number, height: number, length: number, components = 3) {
  const big = (value: number) => [value >> 8, value & 255];
  const head = [
    ...[0xff, 0xd8],
    ...[0xff, 0xe1, 0, 6, 1, 2, 3, 4],
    ...[0xff, 0xc0, 0, 11, 8, ...big(height), ...big(width), components, 0, 0, 0],
    ...[0xff, 0xda, 0, 2],
  ];
  const result = new Uint8Array(length);
  let seed = 1;
  for (let at = 0; at < length; at++) {
    seed = (seed * 16807) % 2147483647;
    result[at] = head[at] ?? seed & 255;
  }
  return result;
}

/** Sizes that act like a real encoder: fewer dots and lower quality make a smaller file. */
const calls: Parameters<EncodeJpeg>[1][] = [];
const encode: EncodeJpeg = async (_, target) => {
  calls.push(target);
  const length = Math.round(200 + (target.width * target.height * target.quality) / 8);
  return fakeJpeg(target.width, target.height, length);
};

const photo = { width: 2000, height: 1000, length: 400_000 };

function addImage(
  context: PDFContext,
  change: Record<string, unknown> = {},
  contents?: Uint8Array,
) {
  const dict = context.obj({
    Type: 'XObject',
    Subtype: 'Image',
    Width: photo.width,
    Height: photo.height,
    BitsPerComponent: 8,
    ColorSpace: 'DeviceRGB',
    Filter: 'DCTDecode',
    ...(change as Record<string, string>),
  });
  return context.register(
    PDFRawStream.of(dict, contents ?? fakeJpeg(photo.width, photo.height, photo.length)),
  );
}

/** One page, 720 by 720 points, that runs `content`. */
async function makePdf(
  content: string,
  objects: (context: PDFContext) => Record<string, PDFRef>,
  edit: (document: PDFDocument) => void = () => {},
) {
  const document = await PDFDocument.create();
  const page = document.addPage([720, 720]);
  const { context } = document;
  page.node.set(name('Resources'), context.obj({ XObject: objects(context) }));
  page.node.set(name('Contents'), context.register(context.stream(content)));
  edit(document);
  return new File([Uint8Array.from(await document.save())], 'in.pdf');
}

async function compress(file: File, goal: CompressGoal = { preset: 'recommended' }) {
  calls.length = 0;
  const percents: number[] = [];
  const output = await compressFile(file, goal, encode, ({ percent }) => {
    if (percent !== undefined) percents.push(percent);
  });
  expect(percents).toEqual([...percents].sort((a, b) => a - b));
  const { context } = await PDFDocument.load(await output.arrayBuffer(), { updateMetadata: false });
  const images = context
    .enumerateIndirectObjects()
    .flatMap(([, object]) =>
      object instanceof PDFRawStream && object.dict.get(name('Subtype')) === name('Image')
        ? [object]
        : [],
    );
  return { output, context, images };
}

const showPhoto = 'q 360 0 0 180 10 10 cm /Photo Do Q';

describe('compressFile', () => {
  it('scales a picture to the size it is shown at', async () => {
    const file = await makePdf(showPhoto, (context) => ({ Photo: addImage(context) }));
    const { output, images } = await compress(file);
    // 360 by 180 points is 5 by 2.5 inches, at 150 dots per inch.
    expect(calls).toEqual([{ width: 750, height: 375, quality: 0.7 }]);
    expect(images[0].dict.get(name('Width'))).toEqual(PDFNumber.of(750));
    expect(images[0].dict.get(name('Height'))).toEqual(PDFNumber.of(375));
    expect(output.size).toBeLessThan(file.size / 5);
  });

  it('uses the largest size when a picture is shown twice, also inside a form', async () => {
    const file = await makePdf(`${showPhoto} 2 0 0 2 0 0 cm /Form Do`, (context) => {
      const Photo = addImage(context);
      const form = {
        Subtype: 'Form',
        Matrix: [1.5, 0, 0, 1.5, 0, 0],
        Resources: { XObject: { Photo } },
      };
      return {
        Photo,
        Form: context.register(context.stream('200 0 0 100 0 0 cm /Photo Do', form)),
      };
    });
    await compress(file);
    expect(calls).toEqual([{ width: 1250, height: 625, quality: 0.7 }]);
  });

  it('keeps the detail of a picture it can’t find, because it may fill the page', async () => {
    const file = await makePdf('', (context) => ({ Photo: addImage(context) }));
    await compress(file);
    expect(calls).toEqual([{ width: 2000, height: 1000, quality: 0.7 }]);
  });

  it.each([
    ['print colors', { ColorSpace: 'DeviceCMYK' }],
    ['a mask', { ImageMask: true, BitsPerComponent: 1, ColorSpace: null }],
    ['changed colors', { Decode: [1, 0, 1, 0, 1, 0] }],
    ['a see-through color', { Mask: [0, 0, 0, 0, 0, 0] }],
    ['a wrong size', { Width: 1999 }],
    ['another format', { Filter: 'JPXDecode' }],
  ])('leaves a picture with %s alone', async (_, change) => {
    const file = await makePdf(showPhoto, (context) => ({ Photo: addImage(context, change) }));
    const { images } = await compress(file);
    expect(calls).toHaveLength(0);
    expect(images[0].contents).toHaveLength(photo.length);
  });

  it('keeps the transparency of a picture as it is', async () => {
    const file = await makePdf(showPhoto, (context) => {
      const mask = addImage(
        context,
        { ColorSpace: 'DeviceGray' },
        fakeJpeg(photo.width, photo.height, 9000, 1),
      );
      return { Photo: addImage(context, { SMask: mask }) };
    });
    const { context, images } = await compress(file);
    expect(calls).toHaveLength(1);
    const lengths = images.map(({ contents }) => contents.length);
    expect(lengths).toContain(9000);
    const shown = images.find(({ dict }) => dict.has(name('SMask')));
    expect(context.lookup(shown?.dict.get(name('SMask')))).toBeInstanceOf(PDFRawStream);
  });

  it('keeps a picture that would not get smaller', async () => {
    const file = await makePdf(showPhoto, (context) => ({
      Photo: addImage(context, {}, fakeJpeg(photo.width, photo.height, 5000)),
    }));
    expect((await compress(file)).images[0].contents).toHaveLength(5000);
  });

  it('keeps the best quality that fits under a size', async () => {
    const file = await makePdf(showPhoto, (context) => ({ Photo: addImage(context) }));
    const sizes = [];
    for (const maxBytes of [60_000, 20_000, 8_000]) {
      const { output } = await compress(file, { maxBytes });
      expect(output.size).toBeLessThanOrEqual(maxBytes);
      sizes.push(output.size);
      expect(calls.length).toBeLessThanOrEqual(4);
    }
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes[0]).toBeGreaterThan(30_000);
  });

  it('gives the smallest file when a size can’t be reached', async () => {
    const file = await makePdf(showPhoto, (context) => ({ Photo: addImage(context) }));
    const { output } = await compress(file, { maxBytes: 1000 });
    expect(calls.at(-1)).toEqual({ width: 360, height: 180, quality: 0.2 });
    expect(output.size).toBeGreaterThan(1000);
    expect(output.size).toBeLessThan(5000);
  });

  it('leaves the pictures alone when the file already fits', async () => {
    const file = await makePdf(showPhoto, (context) => ({ Photo: addImage(context) }));
    const { images } = await compress(file, { maxBytes: 1_000_000 });
    expect(calls).toHaveLength(0);
    expect(images[0].contents).toHaveLength(photo.length);
  });

  it('removes what nothing uses, and keeps everything else', async () => {
    const file = await makePdf(
      showPhoto,
      (context) => ({ Photo: addImage(context) }),
      ({ context, catalog }) => {
        context.register(PDFRawStream.of(context.obj({}), fakeJpeg(1, 1, 50_000)));
        const secret = context.register(PDFRawStream.of(context.obj({}), fakeJpeg(1, 1, 50_000)));
        catalog.set(name('PieceInfo'), context.obj({ App: secret }));
        // An object that was replaced once has another generation number.
        const old = PDFRef.of(context.largestObjectNumber + 5, 2);
        context.assign(old, context.obj({ Note: PDFString.of('kept') }));
        catalog.set(name('Extra'), old);
      },
    );
    const { context, output } = await compress(file, { maxBytes: 420_000 });
    expect(output.size).toBeLessThan(410_000);
    const catalog = context.lookup(context.trailerInfo.Root, PDFDict);
    expect(catalog.lookup(name('Extra'), PDFDict).get(name('Note'))).toEqual(PDFString.of('kept'));
    expect(catalog.has(name('PieceInfo'))).toBe(false);
  });

  it('returns the same file when nothing gets smaller', async () => {
    const document = await PDFDocument.create();
    document.addPage();
    const first = (await compress(new File([Uint8Array.from(await document.save())], 'a.pdf')))
      .output;
    const again = new File([first], 'b.pdf');
    expect((await compress(again)).output).toBe(again);
  });

  it.each([['print colors'], ['ordinary colors']])(
    'takes off a text filter around a picture with %s',
    async (kind) => {
      const jpeg = fakeJpeg(photo.width, photo.height, photo.length);
      const hex = bytes(Array.from(jpeg, (b) => b.toString(16).padStart(2, '0')).join('') + '>');
      const ColorSpace = kind === 'print colors' ? 'DeviceCMYK' : 'DeviceRGB';
      const change = { Filter: ['ASCIIHexDecode', 'DCTDecode'], ColorSpace };
      const file = await makePdf(showPhoto, (context) => ({
        Photo: addImage(context, change, hex),
      }));
      const { images, output } = await compress(file);
      expect(calls).toHaveLength(kind === 'print colors' ? 0 : 1);
      if (kind === 'print colors') expect(images[0].contents).toEqual(jpeg);
      expect(output.size).toBeLessThan(file.size * 0.6);
    },
  );

  it('says when a file is damaged', async () => {
    await expect(compress(new File(['not a PDF'], 'a.pdf'))).rejects.toThrow("can't be compressed");
  });
});

describe('readCommands', () => {
  it('skips text, lists and pictures inside the content', () => {
    const content = bytes(
      '% Do\n(a \\) (b) Do) Tj [(x) -5 <41>] TJ /F1<</A 1>>BDC BI /W 1 ID \x01Do EI /Im#201 Do 1 0 0 -.5 2 3 cm',
    );
    const commands = [...readCommands(content)].filter(({ operator }) =>
      /^(Do|cm)$/.test(operator),
    );
    expect(commands).toEqual([
      { operator: 'Do', numbers: [], name: 'Im#201' },
      { operator: 'cm', numbers: [1, 0, 0, -0.5, 2, 3], name: undefined },
    ]);
  });
});

describe('readJpeg', () => {
  it('reads the size and takes out the camera data', () => {
    const jpeg = readJpeg(fakeJpeg(300, 200, 500));
    expect(jpeg).toMatchObject({ width: 300, height: 200, components: 3 });
    expect(jpeg?.plain).toHaveLength(492);
  });

  it('turns away anything else', () => {
    expect(readJpeg(bytes('GIF89a'))).toBeUndefined();
    expect(readJpeg(fakeJpeg(300, 200, 20))).toBeUndefined();
  });
});

describe('undoPngFilter', () => {
  it('undoes each of the five filters', () => {
    const rows = [
      [0, 10, 20, 30],
      [1, 10, 10, 10],
      [2, 1, 1, 1],
      [3, 5, 5, 5],
      [4, 1, 1, 1],
    ].flat();
    expect([...undoPngFilter(Uint8Array.from(rows), 3, 1)]).toEqual([
      ...[10, 20, 30],
      ...[10, 20, 30],
      ...[11, 21, 31],
      ...[10, 20, 30],
      ...[11, 21, 31],
    ]);
  });
});
