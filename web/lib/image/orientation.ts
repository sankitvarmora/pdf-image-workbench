/**
 * How a JPG must be turned to be the right way up, from 1 (as it is) to 8. Cameras save photos
 * as the sensor sees them, and note this beside them. A PDF ignores the note.
 */
export function readOrientation(bytes: Uint8Array<ArrayBuffer>): number {
  try {
    return find(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)) ?? 1;
  } catch {
    // It ends too early.
    return 1;
  }
}

function find(view: DataView): number | undefined {
  for (let at = 2; view.getUint8(at) === 0xff; at += 2 + view.getUint16(at + 2)) {
    const marker = view.getUint8(at + 1);
    if (marker === 0xda) return undefined;
    // "Exif" in the segment for camera data.
    if (marker !== 0xe1 || view.getUint32(at + 4) !== 0x45786966) continue;
    const start = at + 10;
    const isLittle = view.getUint16(start) === 0x4949;
    const list = start + view.getUint32(start + 4, isLittle);
    for (let entry = 0; entry < view.getUint16(list, isLittle); entry += 1) {
      const place = list + 2 + entry * 12;
      if (view.getUint16(place, isLittle) !== 0x0112) continue;
      const value = view.getUint16(place + 8, isLittle);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return undefined;
}
