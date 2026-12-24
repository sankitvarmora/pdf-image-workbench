export interface JpegInfo {
  width: number;
  height: number;
  /** 1 for gray, 3 for color, 4 for print colors. */
  components: number;
  /**
   * The same picture without camera data and color profile. A PDF ignores both, but a browser
   * would turn the picture and change its colors.
   */
  plain: Uint8Array<ArrayBuffer>;
}

/** Undefined when it isn't a JPEG we understand. */
export function readJpeg(bytes: Uint8Array<ArrayBuffer>): JpegInfo | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const kept = [bytes.subarray(0, 2)];
  let size: Omit<JpegInfo, 'plain'> | undefined;

  for (let at = 2; at + 4 <= bytes.length;) {
    if (bytes[at] !== 0xff) return undefined;
    const marker = bytes[at + 1];
    if (marker === 0xff) {
      at++;
      continue;
    }
    if (marker === 0xda) {
      kept.push(bytes.subarray(at));
      return size && { ...size, plain: join(kept) };
    }
    const end = at + 2 + view.getUint16(at + 2);
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame && at + 10 <= bytes.length) {
      size = {
        height: view.getUint16(at + 5),
        width: view.getUint16(at + 7),
        components: bytes[at + 9],
      };
    }
    if (marker !== 0xe1 && marker !== 0xe2) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return undefined;
}

function join(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}
