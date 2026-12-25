'use client';

import { useEffect, useRef, useState } from 'react';
import { keepPdf, type PdfDocument } from '@/lib/pdf/read-pdf';

/** iPhones can't draw more in one picture. */
const maxPixels = 12_000_000;

/** An open PDF, for as long as the component is on the page. */
export function useOpenPdf(file: File): { document?: PdfDocument; failed: boolean } {
  const [state, setState] = useState<{ document?: PdfDocument; failed: boolean }>({
    failed: false,
  });
  useEffect(() => {
    let isGone = false;
    const { document, close } = keepPdf(file);
    document.then(
      (opened) => !isGone && setState({ document: opened, failed: false }),
      () => !isGone && setState({ failed: true }),
    );
    return () => {
      isGone = true;
      close();
    };
  }, [file]);
  return state;
}

/** How large a page is as it's shown, in points. */
export function usePageSize(document: PdfDocument | undefined, page: number) {
  const [found, setFound] = useState<{ page: number; width: number; height: number }>();
  useEffect(() => {
    let isGone = false;
    void document?.getPage(page + 1).then((opened) => {
      const { width, height } = opened.getViewport({ scale: 1 });
      if (!isGone) setFound({ page, width, height });
    });
    return () => {
      isGone = true;
    };
  }, [document, page]);
  return found?.page === page ? found : undefined;
}

/** Draws one page, sharp at this zoom. */
export function PageCanvas({
  document,
  page,
  scale,
}: {
  document: PdfDocument;
  page: number;
  scale: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let stop = () => {};
    let isGone = false;
    // Waits until the person stops zooming.
    const timer = setTimeout(async () => {
      const opened = await document.getPage(page + 1);
      if (isGone) return;
      const size = opened.getViewport({ scale: 1 });
      const viewport = opened.getViewport({
        scale: Math.min(
          scale * window.devicePixelRatio,
          Math.sqrt(maxPixels / (size.width * size.height)),
        ),
      });
      const canvas = window.document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      canvas.className = 'size-full';
      const drawing = opened.render({ canvas, viewport });
      stop = () => drawing.cancel();
      // It fails when it's stopped.
      const isDrawn = await drawing.promise.then(
        () => true,
        () => false,
      );
      // The old picture stays until the new one is ready, so nothing blinks.
      if (isDrawn && !isGone) ref.current?.replaceChildren(canvas);
    }, 80);
    return () => {
      isGone = true;
      clearTimeout(timer);
      stop();
    };
  }, [document, page, scale]);
  return <div ref={ref} aria-hidden="true" className="absolute inset-0 bg-on-footer" />;
}
