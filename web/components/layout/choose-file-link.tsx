'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/i18n/use-language';

export const dropzoneId = 'add-file';

/** Goes to the home page's drop zone. When already there, opens the file picker. */
export function ChooseFileLink({
  className,
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Link
      href={`/#${dropzoneId}`}
      className={className}
      onClick={(event) => {
        onClick?.();
        // Next.js keeps the last pages in the document, hidden, so look for a visible one.
        const input = Array.from(document.querySelectorAll(`#${dropzoneId}`))
          .find((zone) => zone.checkVisibility())
          ?.querySelector<HTMLInputElement>('input[type=file]');
        if (!input) return;
        event.preventDefault();
        input.click();
      }}
    >
      {t('Choose a file')}
    </Link>
  );
}
