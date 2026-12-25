import { swapExtension } from '@/lib/file-name';
import { copyPages, type PageChoice } from '@/lib/pdf/copy-pages';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';

export async function organizeFile(
  file: File,
  pages: readonly PageChoice[],
  onProgress: ToolJob['onProgress'],
): Promise<File> {
  onProgress({ step: 0 });
  try {
    const pdf = await copyPages(await openPdf(await readBytes(file)), pages);
    return new File([pdf], swapExtension(file.name, 'pdf', '-organized'), {
      type: 'application/pdf',
    });
  } catch (error) {
    if (error instanceof ToolError) throw error;
    throw new ToolError(
      isOutOfMemory(error)
        ? 'This file is too big for this device. Try a smaller one, or use a computer.'
        : "This file is damaged and can't be used. Choose another file.",
    );
  }
}
