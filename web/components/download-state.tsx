'use client';

import { Check, Download, FolderCheck } from 'lucide-react';
import { StatusCard } from '@/components/status-card';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/use-language';

export interface DownloadResult {
  /** The main result, such as "75% smaller". */
  headline: string;
  before: string;
  after: string;
  /** What the person should know about it, such as a size that couldn't be reached. */
  note?: string;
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
  /** Moves focus to the title. Turn off only in the component gallery. */
  focusTitle?: boolean;
}

/**
 * After the work: ready to download, saving, and saved. Takes over from `ProgressState`.
 * `NextTools` goes under it.
 */
export function DownloadState({
  status,
  fileName,
  noun,
  result,
  onDownload,
  anotherLabel,
  onAnother,
  focusTitle = true,
}: DownloadStateProps) {
  const { t } = useLanguage();
  const view = {
    ready: {
      title: t(`Your ${noun} is ready`),
      tile: <Check className="stroke-2" />,
      tileClassName: 'bg-success text-on-status',
    },
    saving: {
      title: t(`Saving your ${noun}`),
      tile: <Download />,
      tileClassName: 'bg-primary-tint-strong text-primary',
    },
    saved: {
      title: t('Saved to your downloads'),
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
            {status === 'ready' && t(`Download ${noun}`)}
            {status === 'saving' && t('Saving')}
            {status === 'saved' && t('Download again')}
          </Button>
          <Button variant="secondary" disabled={status === 'saving'} onClick={onAnother}>
            {t(anotherLabel)}
          </Button>
        </>
      }
    >
      {result && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-marker p-5 text-on-marker">
          <p className="heading text-h2">{t(result.headline)}</p>
          <dl className="grid grid-cols-[auto_auto] gap-x-4 text-label">
            <dt>{t('Before')}</dt>
            <dd className="text-right font-semibold">{result.before}</dd>
            <dt>{t('After')}</dt>
            <dd className="text-right font-semibold">{result.after}</dd>
          </dl>
        </div>
      )}
      {result?.note && <p className="mt-4 text-body">{t(result.note)}</p>}
    </StatusCard>
  );
}
