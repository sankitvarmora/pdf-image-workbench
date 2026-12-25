'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/use-language';
import { cn } from '@/lib/utils';

/** A native dialog, see DESIGN.md. Render it only while it's open. */
export function Modal({
  title,
  wide = false,
  onClose,
  footer,
  children,
}: {
  title: string;
  /** 620px instead of 460px, for something to draw on. */
  wide?: boolean;
  onClose: () => void;
  /** The buttons, with the main one last. */
  footer: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useLanguage();

  // The browser keeps focus inside, and gives it back when the dialog closes.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={cn(
        'm-auto max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] overflow-y-auto rounded-lg bg-surface p-6 text-ink shadow-overlay backdrop:bg-scrim',
        wide ? 'max-w-155' : 'max-w-115',
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="text-title">
          {t(title)}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          className="flex-none"
          aria-label={t('Close')}
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
      {children}
      <div className="mt-6 flex justify-end gap-3 border-t border-line pt-6">{footer}</div>
    </dialog>
  );
}
