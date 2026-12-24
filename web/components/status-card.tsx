'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The card shared by ProgressState and DownloadState, so one can replace the other in place. */
export function StatusCard({
  tile,
  tileClassName,
  title,
  fileName,
  focusTitle = false,
  announcement,
  children,
  actions,
}: {
  tile: ReactNode;
  tileClassName: string;
  title: string;
  fileName: string;
  /** Moves focus to the title when this turns true. */
  focusTitle?: boolean;
  /** Read out by screen readers when it changes. */
  announcement?: string;
  children?: ReactNode;
  actions: ReactNode;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <section className="min-w-0 space-y-6 rounded-md border border-line bg-surface p-5 sm:p-7">
      <header className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-14 flex-none items-center justify-center rounded-sm [&_svg]:size-7',
            tileClassName,
          )}
        >
          {tile}
        </span>
        <div className="min-w-0">
          <h2 ref={titleRef} tabIndex={-1} className="text-title">
            {title}
          </h2>
          <p className="truncate text-ink-muted" title={fileName}>
            {fileName}
          </p>
        </div>
      </header>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {children}
      <div className="flex flex-wrap gap-3">{actions}</div>
    </section>
  );
}
