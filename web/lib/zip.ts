import { Zip, ZipPassThrough } from 'fflate';

/** Puts files in one ZIP. They aren't made smaller, because PDFs and pictures can't be. */
export async function zipFiles(files: readonly File[], name: string): Promise<File> {
  const pieces: Blob[] = [];
  let failure: Error | undefined;
  const zip = new Zip((error, chunk) => {
    if (error) failure = error;
    // A Blob for each piece, so the browser can move them to disk.
    else pieces.push(new Blob([chunk as Uint8Array<ArrayBuffer>]));
  });
  const names = uniqueNames(files.map((file) => file.name));
  for (const [index, file] of files.entries()) {
    const entry = new ZipPassThrough(names[index]);
    zip.add(entry);
    entry.push(new Uint8Array(await file.arrayBuffer()), true);
  }
  zip.end();
  if (failure) throw failure;
  return new File(pieces, name, { type: 'application/zip' });
}

/** "a.jpg" twice becomes "a.jpg" and "a (2).jpg", so no file replaces another. */
export function uniqueNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    let unique = name;
    // Windows sees no difference between A and a.
    for (let copy = 2; used.has(unique.toLowerCase()); copy += 1) {
      unique = name.replace(/(\.[^.]*)?$/, (extension) => ` (${copy})${extension}`);
    }
    used.add(unique.toLowerCase());
    return unique;
  });
}
