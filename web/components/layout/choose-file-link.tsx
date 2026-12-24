'use client';

import Link from 'next/link';

export const dropzoneId = 'add-file';

/** Goes to the home page's drop zone. When already there, opens the file picker. */
export function ChooseFileLink({
  className,
  onClick,
}: {
  className?: string;
  onClick?: () => void;
}) {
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
      Choose a file
    </Link>
  );
}
