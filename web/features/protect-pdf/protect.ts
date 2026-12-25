import type { QpdfInstance } from '@neslinesli93/qpdf-wasm';
import { removeUnused } from '@/features/compress-pdf/clean-up';
import { swapExtension } from '@/lib/file-name';
import { PdfWriter } from '@/lib/pdf/pdf-writer';
import { isOutOfMemory, readBytes } from '@/lib/pdf/read-bytes';
import { openPdf } from '@/lib/pdf/source-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';

/** qpdf, with the one part of its file system that its types leave out. */
export type Qpdf = QpdfInstance & {
  FS: { writeFile: (path: string, data: string | Uint8Array) => void };
};

/** Encrypts a PDF with AES-256, so nobody can open it without the password. */
export async function protectFile(
  file: File,
  password: string,
  loadQpdf: () => Promise<Qpdf>,
  onProgress: ToolJob['onProgress'],
): Promise<File> {
  onProgress({ step: 0 });
  const [plain, qpdf] = await Promise.all([cleanCopy(file), loadQpdf()]);
  onProgress({ step: 1 });
  try {
    qpdf.FS.writeFile('/in.pdf', new Uint8Array(await plain.arrayBuffer()));
    // In a file, one on each line, so no letter of the password has a meaning for qpdf.
    const settings = [
      ...['--encrypt', `--user-password=${password}`, `--owner-password=${password}`],
      ...['--bits=256', '--', '/in.pdf', '/out.pdf'],
    ];
    qpdf.FS.writeFile('/settings', settings.join('\n'));
    // 3 means that it worked, with a warning about the file.
    if (![0, 3].includes(qpdf.callMain(['@/settings']))) throw new Error('qpdf failed');
    const bytes = qpdf.FS.readFile('/out.pdf') as Uint8Array<ArrayBuffer>;
    return new File([bytes], swapExtension(file.name, 'pdf', '-protected'), {
      type: 'application/pdf',
    });
  } catch (error) {
    throw toToolError(error);
  }
}

/** The file without scripts, and without older versions of its pages. */
async function cleanCopy(file: File): Promise<Blob> {
  try {
    const { context } = await openPdf(await readBytes(file));
    removeUnused(context);
    return new PdfWriter(context).finish();
  } catch (error) {
    throw toToolError(error);
  }
}

function toToolError(error: unknown): ToolError {
  if (error instanceof ToolError) return error;
  return new ToolError(
    isOutOfMemory(error)
      ? 'This file is too big for this device. Try a smaller one, or use a computer.'
      : "This file is damaged and can't be used. Choose another file.",
  );
}
