// Finds the pictures in a HEIC file (ISO/IEC 23008-12), so that the device's own video decoder
// can open them. Phones cut a photo into tiles, and save each as one frame of HEVC video. No
// browser code, so Vitest can test it.

export interface HeicPicture {
  /** Such as "hvc1.3.E.L90.B0", for a VideoDecoder. */
  codec: string;
  /** Settings of the decoder, from the file. Undefined where the frames have them. */
  description?: Uint8Array;
  tile: { width: number; height: number };
  columns: number;
  /** Row by row. */
  tiles: Uint8Array[];
  /** The size of the whole picture. The last tiles can go over its edge. */
  width: number;
  height: number;
  /** What to do before it's shown, in this order. Turns go to the left. */
  changes: ({ type: 'turn'; degrees: number } | { type: 'mirror'; sides: 'left' | 'top' })[];
}

interface Box {
  type: string;
  /** Without the header. */
  start: number;
  end: number;
}

interface Item {
  type: string;
  parts: { start: number; length: number }[];
  /** Its place is in the `idat` box, and not in the file. */
  isInside: boolean;
  properties: Box[];
}

/** Throws if the file is damaged, or isn't a HEIC that phones make. */
export function readHeic(file: Uint8Array): HeicPicture {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const text = (at: number) => String.fromCharCode(...file.subarray(at, at + 4));

  function boxes(from: number, to: number): Box[] {
    const found: Box[] = [];
    for (let at = from; at + 8 <= to;) {
      let size = view.getUint32(at);
      let header = 8;
      if (size === 1) {
        size = Number(view.getBigUint64(at + 8));
        header = 16;
      } else if (size === 0) {
        size = to - at;
      }
      if (size < header || at + size > to) throw new Error('Broken box');
      found.push({ type: text(at + 4), start: at + header, end: at + size });
      at += size;
    }
    return found;
  }
  const find = (list: Box[], type: string) => {
    const box = list.find((item) => item.type === type);
    if (!box) throw new Error(`No ${type}`);
    return box;
  };
  /** Reads a number of 0, 2, 4 or 8 bytes. */
  const sized = (at: number, bytes: number) => {
    if (bytes === 0) return 0;
    if (bytes === 2) return view.getUint16(at);
    return bytes === 4 ? view.getUint32(at) : Number(view.getBigUint64(at));
  };

  const meta = find(boxes(0, file.length), 'meta');
  // Four bytes come first: the version and flags.
  const inMeta = boxes(meta.start + 4, meta.end);
  const items = new Map<number, Item>();
  const item = (id: number) => {
    const found = items.get(id);
    if (!found) throw new Error('No item');
    return found;
  };

  const info = find(inMeta, 'iinf');
  const infoStart = info.start + (view.getUint8(info.start) === 0 ? 6 : 8);
  for (const { type, start } of boxes(infoStart, info.end)) {
    const version = view.getUint8(start);
    if (type !== 'infe' || version < 2) continue;
    const id = version === 2 ? view.getUint16(start + 4) : view.getUint32(start + 4);
    const kind = text(start + (version === 2 ? 8 : 10));
    items.set(id, { type: kind, parts: [], isInside: false, properties: [] });
  }

  readPlaces(find(inMeta, 'iloc'));
  function readPlaces({ start }: Box) {
    const version = view.getUint8(start);
    const sizes = view.getUint16(start + 4);
    const [offsetSize, lengthSize, baseSize] = [sizes >> 12, (sizes >> 8) & 15, (sizes >> 4) & 15];
    const indexSize = version === 0 ? 0 : sizes & 15;
    const idSize = version < 2 ? 2 : 4;
    let at = start + 6;
    const count = sized(at, idSize);
    at += idSize;
    for (let index = 0; index < count; index++) {
      const target = items.get(sized(at, idSize));
      at += idSize;
      let method = 0;
      if (version > 0) {
        method = view.getUint16(at) & 15;
        at += 2;
      }
      // Skips which file it's in, which is always this one.
      at += 2;
      const base = sized(at, baseSize);
      at += baseSize;
      const parts = view.getUint16(at);
      at += 2;
      for (let part = 0; part < parts; part++) {
        at += indexSize;
        const offset = sized(at, offsetSize);
        at += offsetSize;
        const length = sized(at, lengthSize);
        at += lengthSize;
        target?.parts.push({ start: base + offset, length });
      }
      if (target) target.isInside = method === 1;
    }
  }

  const inProperties = boxes(find(inMeta, 'iprp').start, find(inMeta, 'iprp').end);
  const container = find(inProperties, 'ipco');
  const properties = boxes(container.start, container.end);
  for (const { type, start } of inProperties) {
    if (type !== 'ipma') continue;
    const version = view.getUint8(start);
    const isWide = (view.getUint8(start + 3) & 1) === 1;
    const idSize = version === 0 ? 2 : 4;
    let at = start + 8;
    for (let index = 0; index < view.getUint32(start + 4); index++) {
      const target = items.get(sized(at, idSize));
      at += idSize;
      const count = view.getUint8(at++);
      for (let one = 0; one < count; one++) {
        const number = isWide ? view.getUint16(at) & 0x7fff : view.getUint8(at) & 0x7f;
        at += isWide ? 2 : 1;
        const property = properties[number - 1];
        if (property) target?.properties.push(property);
      }
    }
  }

  const inside = inMeta.find(({ type }) => type === 'idat')?.start ?? 0;
  const contents = ({ parts, isInside }: Item): Uint8Array => {
    const pieces = parts.map(({ start, length }) => {
      const from = start + (isInside ? inside : 0);
      // No length means the rest of the file.
      const to = length === 0 ? file.length : from + length;
      if (from >= to || to > file.length) throw new Error('Item outside the file');
      return file.subarray(from, to);
    });
    if (pieces.length === 0) throw new Error('Empty item');
    if (pieces.length === 1) return pieces[0];
    const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
    let at = 0;
    for (const piece of pieces) {
      all.set(piece, at);
      at += piece.length;
    }
    return all;
  };
  const sizeOf = ({ properties: list }: Item) => {
    const { start } = find(list, 'ispe');
    return { width: view.getUint32(start + 4), height: view.getUint32(start + 8) };
  };

  const main = find(inMeta, 'pitm');
  const mainId = sized(main.start + 4, view.getUint8(main.start) === 0 ? 2 : 4);
  const primary = item(mainId);

  let columns = 1;
  let tileItems = [primary];
  let size = sizeOf(primary);
  if (primary.type === 'grid') {
    const grid = contents(primary);
    const data = new DataView(grid.buffer, grid.byteOffset, grid.byteLength);
    const rows = data.getUint8(2) + 1;
    columns = data.getUint8(3) + 1;
    size =
      (data.getUint8(1) & 1) === 0
        ? { width: data.getUint16(4), height: data.getUint16(6) }
        : { width: data.getUint32(4), height: data.getUint32(8) };
    tileItems = tilesOf(mainId).map(item);
    if (tileItems.length !== rows * columns) throw new Error('Tiles are missing');
  }

  function tilesOf(id: number): number[] {
    const { start, end } = find(inMeta, 'iref');
    const idSize = view.getUint8(start) === 0 ? 2 : 4;
    for (const box of boxes(start + 4, end)) {
      if (box.type !== 'dimg' || sized(box.start, idSize) !== id) continue;
      const count = view.getUint16(box.start + idSize);
      return Array.from({ length: count }, (_, index) =>
        sized(box.start + idSize + 2 + index * idSize, idSize),
      );
    }
    throw new Error('No tiles');
  }

  const [first] = tileItems;
  if (tileItems.some(({ type }) => type !== first.type)) throw new Error('Mixed tiles');
  const settings = first.properties.find(({ type }) => type === 'hvcC' || type === 'av1C');
  if (!settings) throw new Error('No settings for the decoder');
  const record = file.slice(settings.start, settings.end);
  const isHevc = settings.type === 'hvcC';

  return {
    codec: isHevc ? hevcCodec(record) : av1Codec(record),
    description: isHevc ? record : undefined,
    tile: sizeOf(first),
    columns,
    tiles: tileItems.map(contents),
    ...size,
    changes: primary.properties.flatMap(({ type, start }): HeicPicture['changes'] => {
      if (type === 'irot') return [{ type: 'turn', degrees: (view.getUint8(start) & 3) * 90 }];
      if (type !== 'imir') return [];
      return [{ type: 'mirror', sides: (view.getUint8(start) & 1) === 1 ? 'left' : 'top' }];
    }),
  };
}

/** The name of these settings, as in ISO/IEC 14496-15, annex E. */
export function hevcCodec(record: Uint8Array): string {
  const space = ['', 'A', 'B', 'C'][record[1] >> 6];
  const tier = (record[1] & 0x20) === 0 ? 'L' : 'H';
  const profile = record[1] & 0x1f;
  // The bits of this number are written the other way round.
  let flags = 0;
  for (let bit = 0; bit < 32; bit++) {
    if ((record[2 + (bit >> 3)] >> (7 - (bit & 7))) & 1) flags += 2 ** bit;
  }
  const limits = Array.from(record.subarray(6, 12));
  while (limits.at(-1) === 0) limits.pop();
  const hex = (value: number) => value.toString(16).toUpperCase();
  return ['hvc1', space + profile, hex(flags), tier + record[12], ...limits.map(hex)].join('.');
}

function av1Codec(record: Uint8Array): string {
  const two = (value: number) => String(value).padStart(2, '0');
  const isDeep = (record[2] & 0x40) !== 0;
  const isTwelve = (record[2] & 0x20) !== 0;
  const tier = (record[2] & 0x80) === 0 ? 'M' : 'H';
  const bits = isDeep ? (isTwelve ? 12 : 10) : 8;
  return `av01.${record[1] >> 5}.${two(record[1] & 31)}${tier}.${two(bits)}`;
}
