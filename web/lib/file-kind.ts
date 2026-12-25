import { isAccepted } from './accept-files';
import type { FileKind } from './tools';

/** What counts as each kind, in the format of `<input accept>`. */
const acceptByKind: Record<FileKind, string> = {
  pdf: '.pdf,application/pdf',
  image: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp',
  heic: '.heic,.heif,image/heic,image/heif',
};
const kinds: readonly FileKind[] = ['pdf', 'image', 'heic'];

/** Every kind of file the site opens. */
export const acceptAnyKind = Object.values(acceptByKind).join(',');

/** Undefined for a file that no tool opens, such as a ZIP. */
export function fileKind(file: Pick<File, 'name' | 'type'>): FileKind | undefined {
  return kinds.find((kind) => isAccepted(file, acceptByKind[kind]));
}
