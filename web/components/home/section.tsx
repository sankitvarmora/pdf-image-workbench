import type { ReactNode } from 'react';

/** A full-width home page section with its heading. */
export function Section({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
        <h2 id={id} className="text-h3 md:text-h2">
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}
