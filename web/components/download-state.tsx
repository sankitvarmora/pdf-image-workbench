'use client';

import { Check, Download, FolderCheck } from 'lucide-react';
import Link from 'next/link';
import { StatusCard } from '@/components/status-card';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { toolHref, type Tool } from '@/lib/tools';

export interface DownloadResult {
  /** The main result, such as "75% smaller". */
  headline: string;
  before: string;
  after: string;
}

export interface DownloadStateProps {
  status: 'ready' | 'saving' | 'saved';
  fileName: string;
  /** What was made, such as "PDF" or "picture". */
  noun: string;
  /** Leave out when there is no meaningful result to show. */
  result?: DownloadResult;
  onDownload: () => void;
  /** Such as "Compress another". */
  anotherLabel: string;
  onAnother: () => void;
  /** Suggested once the file is saved. */
  nextTool?: Tool;
  /** Moves focus to the title. Turn off only in the component gallery. */
  focusTitle?: boolean;
}

/** After the work: ready to download, saving, and saved. Takes over from `ProgressState`. */
export function DownloadState({
  status,
  fileName,
  noun,
  result,
  onDownload,
  anotherLabel,
  onAnother,
  nextTool,
  focusTitle = true,
}: DownloadStateProps) {
  const view = {
    ready: {
      title: `Your ${noun} is ready`,
      tile: <Check className="stroke-2" />,
      tileClassName: 'bg-success text-on-status',
    },
    saving: {
      title: `Saving your ${noun}`,
      tile: <Download />,
      tileClassName: 'bg-primary-tint-strong text-primary',
    },
    saved: {
      title: 'Saved to your downloads',
      tile: <FolderCheck />,
      tileClassName: 'bg-success text-on-status',
    },
  }[status];

  return (
    <StatusCard
      {...view}
      fileName={fileName}
      focusTitle={focusTitle}
      announcement={view.title}
      actions={
        <>
          <Button loading={status === 'saving'} onClick={onDownload}>
            {status !== 'saving' && <Download aria-hidden="true" />}
            {status === 'ready' && `Download ${noun}`}
            {status === 'saving' && 'Saving'}
            {status === 'saved' && 'Download again'}
          </Button>
          {status === 'saved' && nextTool ? (
            <Link href={toolHref(nextTool)} className={buttonVariants({ variant: 'secondary' })}>
              <nextTool.icon aria-hidden="true" />
              {nextTool.name}
            </Link>
          ) : (
            <Button variant="secondary" disabled={status === 'saving'} onClick={onAnother}>
              {anotherLabel}
            </Button>
          )}
        </>
      }
    >
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-marker p-5 text-on-marker">
          <p className="heading text-h2">{result.headline}</p>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 text-label">
            <dt>Before</dt>
            <dd className="text-right font-semibold">{result.before}</dd>
            <dt>After</dt>
            <dd className="text-right font-semibold">{result.after}</dd>
          </dl>
        </div>
      )}
    </StatusCard>
  );
}
