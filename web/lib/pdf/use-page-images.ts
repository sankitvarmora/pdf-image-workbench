import { useEffect, useMemo } from 'react';
import { keepPdf, type PdfDocument } from './read-pdf';

export interface PageImages {
  /** The address of a small picture of a page, counted from 0. Rejects if it can't be drawn. */
  get: (index: number) => Promise<string>;
}

/** Draws small pictures of the pages of an open PDF, one at a time and each only once. */
export function usePageImages(file: File, width: number): PageImages {
  const images = useMemo(() => createImages(file, width), [file, width]);
  useEffect(() => images.open(), [images]);
  return images;
}

function createImages(file: File, width: number) {
  let pdf: ReturnType<typeof keepPdf> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const urls = new Map<number, Promise<string>>();

  return {
    /** Returns what to do when the page doesn't need them any more. */
    open() {
      return () => {
        pdf?.close();
        pdf = undefined;
        for (const url of urls.values()) url.then(URL.revokeObjectURL, () => {});
        urls.clear();
      };
    },
    get(index: number) {
      const known = urls.get(index);
      if (known) return known;
      const url = queue.then(async () => {
        pdf ??= keepPdf(file);
        return URL.createObjectURL(await drawSmall(await pdf.document, index, width));
      });
      queue = url.catch(() => {});
      urls.set(index, url);
      return url;
    },
  };
}

async function drawSmall(document: PdfDocument, index: number, width: number): Promise<Blob> {
  const page = await document.getPage(index + 1);
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / Math.max(size.width, size.height * 0.75) });
  const canvas = window.document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvas, viewport }).promise;
  page.cleanup();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Not drawn')))),
  );
}
