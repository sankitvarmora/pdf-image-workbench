export function countFiles(count: number): string {
  return count === 1 ? '1 file' : `${count} files`;
}

export function countPages(count: number): string {
  return count === 1 ? '1 page' : `${count} pages`;
}

/** Whole KB below 1 MB, because upload limits on forms are set in KB. */
export function formatBytes(bytes: number): string {
  const kb = bytes / 1024;
  if (Math.round(kb) < 1024) return `${bytes === 0 ? 0 : Math.max(1, Math.round(kb))} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}
