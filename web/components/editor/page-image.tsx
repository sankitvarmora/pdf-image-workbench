'use client';

import { useEffect, useRef, useState } from 'react';
import { Spinner } from '@/components/ui/spinner';
import type { PageImages } from '@/lib/pdf/use-page-images';
import { cn } from '@/lib/utils';

/** A small picture of a page. Drawn only once it comes near the screen. */
export function PageImage({
  images,
  index,
  className,
  turn = 0,
}: {
  images: PageImages;
  index: number;
  className?: string;
  turn?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let isGone = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        images.get(index).then(
          (found) => !isGone && setUrl(found),
          () => !isGone && setFailed(true),
        );
      },
      { rootMargin: '300px' },
    );
    observer.observe(element);
    return () => {
      isGone = true;
      observer.disconnect();
    };
  }, [images, index]);

  return (
    <span ref={ref} className={cn('flex items-center justify-center', className)}>
      {url ? (
        // The picture is a local blob, so there is nothing for next/image to optimise.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          draggable={false}
          style={{ rotate: `${turn}deg` }}
          className="max-h-full max-w-full border border-disabled-line"
        />
      ) : (
        !failed && <Spinner className="size-6 text-primary" />
      )}
    </span>
  );
}
