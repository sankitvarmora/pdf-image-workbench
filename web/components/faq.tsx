import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FaqItem {
  question: string;
  answer: string;
}

/** A full-width FAQ section. The first answer starts open. */
export function Faq({
  title,
  items,
  large = false,
}: {
  title: string;
  items: readonly FaqItem[];
  /** Larger questions, for the home page. */
  large?: boolean;
}) {
  return (
    <section aria-labelledby="faq" className="bg-surface">
      <div className="mx-auto grid max-w-page gap-8 px-5 py-16 md:px-8 lg:grid-cols-[5fr_8fr] lg:px-16 lg:py-24">
        <h2 id="faq" className="text-h3 md:text-h2">
          {title}
        </h2>
        <div className="border-t border-control">
          {items.map((item, index) => (
            <details
              key={item.question}
              open={index === 0}
              className="group border-b border-control"
            >
              <summary
                className={cn(
                  'flex cursor-pointer list-none items-center justify-between gap-4 py-6 font-semibold [&::-webkit-details-marker]:hidden',
                  large && 'py-5.5 text-body-lg',
                )}
              >
                {item.question}
                <Plus aria-hidden="true" className="size-6 text-primary group-open:hidden" />
                <Minus aria-hidden="true" className="hidden size-6 text-primary group-open:block" />
              </summary>
              <p className="max-w-160 pb-6 text-body-lg text-ink-muted">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
