import { noText, textFile } from '@/features/ocr-pdf/read-scan';
import { swapExtension } from '@/lib/file-name';
import { drawPage, textOfPage } from '@/lib/ocr/pdf-pages';
import { maxOcrPixels, readWords } from '@/lib/ocr/read-words';
import { withPdf } from '@/lib/pdf/read-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';

/** By its first bytes, because names are often wrong. */
export async function isPdf(file: File): Promise<boolean> {
  // Some programs put a few bytes before it.
  return (await file.slice(0, 1024).text()).includes('%PDF-');
}

/** Reads the words of pictures and PDFs, one file after the other, into one text file. */
export async function extractText(files: File[], language: string, job: ToolJob): Promise<File> {
  const texts: string[] = [];
  for (const [index, file] of files.entries()) {
    const share = 100 / files.length;
    // The percent of all files together.
    const own: ToolJob = {
      signal: job.signal,
      onProgress: ({ percent, ...change }) =>
        job.onProgress({
          ...change,
          ...(percent !== undefined && { percent: (index + percent / 100) * share }),
        }),
    };
    texts.push(
      (await isPdf(file))
        ? await readPages(file, language, own)
        : await readPicture(file, language, own),
    );
  }
  if (!texts.some(Boolean)) throw noText();
  const parts =
    files.length === 1
      ? texts
      : files.map(({ name }, index) => `${name}\n\n${texts[index]}`.trimEnd());
  return textFile(parts, files.length === 1 ? swapExtension(files[0].name, 'txt') : 'text.txt');
}

const input = (language: string) => ({
  language,
  layers: false,
  steps: { load: 0, read: 1 },
  upTo: 100,
});

function readPages(file: File, language: string, job: ToolJob): Promise<string> {
  return withPdf(file, async (document) => {
    const texts: string[] = [];
    for (let index = 0; index < document.numPages; index++) {
      job.signal.throwIfAborted();
      texts.push(await textOfPage(document, index));
    }
    const scans = texts.flatMap((text, index) => (text ? [] : [index]));
    const pages = await readWords(
      scans.length,
      (index, canvas) => drawPage(document, scans[index], canvas),
      input(language),
      job,
    );
    pages.forEach(({ text }, index) => {
      texts[scans[index]] = text;
    });
    return texts.filter(Boolean).join('\n\n');
  });
}

async function readPicture(file: File, language: string, job: ToolJob): Promise<string> {
  const [{ text }] = await readWords(
    1,
    (_, canvas) => drawPicture(file, canvas),
    input(language),
    job,
  );
  return text;
}

async function drawPicture(file: File, canvas: HTMLCanvasElement) {
  let picture: ImageBitmap;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new ToolError(
      `${file.name} can't be opened. It may have been moved or changed. Add it again, then try again.`,
    );
  }
  try {
    const { width, height } = picture;
    // Small letters are easier to read when they're larger.
    const wanted = Math.max(1, Math.min(3, 1600 / Math.max(width, height)));
    const scale = Math.min(wanted, Math.sqrt(maxOcrPixels / (width * height)));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.imageSmoothingQuality = 'high';
    // Nothing would be black, as the letters are.
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  } finally {
    picture.close();
  }
}
