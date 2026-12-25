import { swapExtension } from '@/lib/file-name';
import { drawPage, textOfPage } from '@/lib/ocr/pdf-pages';
import { readWords } from '@/lib/ocr/read-words';
import { withPdf } from '@/lib/pdf/read-pdf';
import { ToolError, type ToolJob } from '@/lib/tool-job';
import { runWorker } from '@/lib/worker-job';
import type { WordLayer } from './add-words';
import type { AddWordsInput } from './add-words.worker';

export interface OcrOptions {
  language: string;
  output: string;
}

export const ocrSteps = ['Loading the text reader', 'Reading the words', 'Writing the new file'];

/** Reads the pages that have no text yet, and makes a PDF or a text file. */
export async function readScan(
  file: File,
  { language, output }: OcrOptions,
  job: ToolJob,
): Promise<File> {
  const { signal, onProgress } = job;
  const isPdf = output === 'pdf';
  const { texts, layers } = await withPdf(file, async (document) => {
    const texts: string[] = [];
    for (let index = 0; index < document.numPages; index++) {
      signal.throwIfAborted();
      texts.push(await textOfPage(document, index));
    }
    const scans = texts.flatMap((text, index) => (text ? [] : [index]));
    if (isPdf && scans.length === 0) {
      throw new ToolError(
        "You can already select and search the words in this file, so there's nothing to do.",
      );
    }
    const pages = await readWords(
      scans.length,
      (index, canvas) => drawPage(document, scans[index], canvas),
      { language, layers: isPdf, steps: { load: 0, read: 1 }, upTo: 95 },
      job,
    );
    const layers: WordLayer[] = [];
    pages.forEach(({ text, layer }, index) => {
      texts[scans[index]] = text;
      if (layer && text) layers.push({ page: scans[index], pdf: layer });
    });
    return { texts, layers };
  });

  if (isPdf ? layers.length === 0 : !texts.some(Boolean)) throw noText();
  onProgress({ step: 2, percent: 95 });
  if (!isPdf) return textFile(texts, swapExtension(file.name, 'txt'));
  return runWorker<AddWordsInput, File>(
    new Worker(new URL('./add-words.worker.ts', import.meta.url), { type: 'module' }),
    { file, layers },
    job,
  );
}

export const noText = () =>
  new ToolError('We found no words in this file. Try a sharper scan, or another language.');

export const textFile = (texts: readonly string[], name: string) =>
  new File([`${texts.filter(Boolean).join('\n\n')}\n`], name, { type: 'text/plain' });
