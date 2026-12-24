import { ToolError } from '@/lib/tool-job';

/** Reads a whole file. Throws a ToolError when it's gone. */
export async function readBytes(file: File): Promise<ArrayBuffer> {
  try {
    return await file.arrayBuffer();
  } catch (error) {
    if (isOutOfMemory(error)) throw error;
    throw new ToolError(
      `${file.name} can't be opened. It may have been moved or changed. Add it again, then try again.`,
    );
  }
}

/** Browsers throw a RangeError when there is no room for a file. */
export function isOutOfMemory(error: unknown): boolean {
  return error instanceof RangeError && /alloc|array (buffer )?length|memory/i.test(error.message);
}
