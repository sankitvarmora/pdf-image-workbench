/** What every image tool opens, for `accept` and `acceptLabel` of ToolPage. */
export const imageAccept = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
export const imageAcceptLabel = 'JPG, PNG or WebP';

export type PictureType = 'image/jpeg' | 'image/png' | 'image/webp';

/** The type by the first bytes, because names are often wrong. */
export async function pictureType(file: Blob): Promise<PictureType> {
  const [first, second] = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  if (first === 0xff && second === 0xd8) return 'image/jpeg';
  return first === 0x52 && second === 0x49 ? 'image/webp' : 'image/png';
}

export const extensionOf = (type: string) =>
  type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
