'use client';

import { Check, Minus, TriangleAlert, type LucideIcon } from 'lucide-react';
import { StatusCard } from '@/components/status-card';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Spinner } from '@/components/ui/spinner';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import type { CategoryId } from '@/lib/tools';
import { cn } from '@/lib/utils';

interface Common {
  fileName: string;
}

interface Waiting extends Common {
  status: 'waiting';
  category: CategoryId;
  icon: LucideIcon;
  /** Such as "Ready to compress". */
  title: string;
  /** Pages and size, such as "12 pages, 8.4 MB". */
  details: string;
  /** Such as "Compress PDF". */
  actionLabel: string;
  onStart: () => void;
  onChangeFile: () => void;
}

interface Processing extends Common {
  status: 'processing';
  /** Such as "Compressing". */
  title: string;
  /** Pass only a real percentage. Without one, the current step shows the progress. */
  percent?: number;
  steps: readonly string[];
  /** Index of the step being worked on. Earlier steps are done. */
  currentStep: number;
  onCancel: () => void;
  /** Moves focus to the title, for when the button that started the work is gone. */
  focusTitle?: boolean;
}

interface Failed extends Common {
  status: 'error';
  /** Such as "Compressing stopped at 62%". */
  title: string;
  percent?: number;
  /** What went wrong and what to do next. */
  message: string;
  /** Set to false if the original could have changed. */
  originalUnchanged?: boolean;
  /** The way forward, such as "Try again". */
  actionLabel: string;
  onAction: () => void;
  onChooseAnother: () => void;
  /** Moves focus to the title. Turn off only in the component gallery. */
  focusTitle?: boolean;
}

export type ProgressStateProps = Waiting | Processing | Failed;

/** Before and during the work. When it finishes, show `DownloadState` in the same place. */
export function ProgressState(props: ProgressStateProps) {
  const { t } = useLanguage();
  if (props.status === 'waiting') {
    const Icon = props.icon;
    return (
      <StatusCard
        tile={<Icon />}
        tileClassName={cn('text-on-category', categoryClasses[props.category].fill)}
        title={t(props.title)}
        fileName={props.fileName}
        actions={
          <>
            <Button onClick={props.onStart}>{t(props.actionLabel)}</Button>
            <Button variant="secondary" onClick={props.onChangeFile}>
              {t('Change file')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <ProgressBar value={0} label={t(props.title)} />
          <p className="text-small text-ink-muted">{props.details}</p>
        </div>
      </StatusCard>
    );
  }

  if (props.status === 'error') {
    const { originalUnchanged = true, focusTitle = true } = props;
    return (
      <StatusCard
        // A new card, so focus moves to the title even when it replaces the progress.
        key="error"
        tile={<TriangleAlert />}
        tileClassName="bg-error text-on-status"
        title={t(props.title)}
        fileName={props.fileName}
        focusTitle={focusTitle}
        actions={
          <>
            <Button onClick={props.onAction}>{t(props.actionLabel)}</Button>
            <Button variant="secondary" onClick={props.onChooseAnother}>
              {t('Choose another file')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {props.percent !== undefined && (
            <ProgressBar value={props.percent} label={t(props.title)} tone="error" />
          )}
          <p role="alert">
            {t(props.message)}
            {originalUnchanged && ` ${t('Your original file is unchanged.')}`}
          </p>
        </div>
      </StatusCard>
    );
  }

  const { percent, steps, currentStep } = props;
  const title = t(props.title);
  return (
    <StatusCard
      tile={<Spinner />}
      tileClassName="bg-primary-tint-strong text-primary"
      title={percent === undefined ? title : `${title}, ${Math.round(percent)}%`}
      fileName={props.fileName}
      focusTitle={props.focusTitle}
      // The step, not the percentage, so screen readers aren't interrupted all the time.
      announcement={`${title}. ${t(steps[currentStep]) ?? ''}`}
      actions={
        <Button variant="secondary" onClick={props.onCancel}>
          {t('Cancel')}
        </Button>
      }
    >
      {percent !== undefined && <ProgressBar value={percent} label={title} />}
      {steps.length > 0 && (
        <ol className="space-y-3">
          {steps.map((step, index) => {
            const done = index < currentStep;
            const current = index === currentStep;
            return (
              <li
                key={step}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-3',
                  current && 'font-semibold',
                  !done && !current && 'text-ink-muted',
                )}
              >
                {done && <Check aria-hidden="true" className="size-5 stroke-2 text-success" />}
                {current && <Spinner className="text-primary" />}
                {!done && !current && <Minus aria-hidden="true" className="size-5" />}
                {t(step)}
                {done && <span className="sr-only">{t('(done)')}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </StatusCard>
  );
}
