// Hands a file from the home page to the tool someone picks for it. It stays in memory.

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
