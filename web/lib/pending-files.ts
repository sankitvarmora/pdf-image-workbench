// Hands a file to the tool someone picks for it, from the home page or from another tool.
// Nothing is copied or sent. Large results are already on disk, see disk-files.ts.

let pending: { slug: string; files: File[] } | undefined;

export function passFiles(slug: string, files: File[]) {
  pending = { slug, files };
}

/** The files waiting for this tool. They are given out once. */
export function takeFiles(slug: string): File[] {
  if (pending?.slug !== slug) return [];
  const { files } = pending;
  pending = undefined;
  return files;
}
