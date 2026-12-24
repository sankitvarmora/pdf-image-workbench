import { Minus, Plus } from 'lucide-react';
import { categoryClasses } from '@/lib/category-classes';
import { toolContent } from '@/lib/tool-content';
import type { Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

/** The how-to steps and FAQ below a tool, from lib/tool-content.ts. A Server Component. */
export function ToolSeo({ tool }: { tool: Tool }) {
  const content = toolContent[tool.slug];
  if (!content) return null;
  const { howTo, faq } = content;

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <>
      <section aria-labelledby="how-to" className="bg-sunken">
        <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
          <h2 id="how-to" className="text-h3 md:text-h2">
            {howTo.title}
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
            {howTo.steps.map((step, index) => (
              <li key={step.title} className="border-t-2 border-ink pt-5">
                <span
                  aria-hidden="true"
                  className={cn('heading block text-h1', categoryClasses[tool.category].text)}
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-h4">{step.title}</h3>
                <p className="mt-1 text-body text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="faq" className="bg-surface">
        <div className="mx-auto grid max-w-page gap-8 px-5 py-16 md:px-8 lg:grid-cols-[5fr_8fr] lg:px-16 lg:py-24">
          <h2 id="faq" className="text-h3 md:text-h2">
            {faq.title}
          </h2>
          <div className="border-t border-control">
            {faq.items.map((item, index) => (
              <details
                key={item.question}
                open={index === 0}
                className="group border-b border-control"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 font-semibold [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <Plus aria-hidden="true" className="size-6 text-primary group-open:hidden" />
                  <Minus
                    aria-hidden="true"
                    className="hidden size-6 text-primary group-open:block"
                  />
                </summary>
                <p className="max-w-2xl pb-6 text-body-lg text-ink-muted">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          // Escaped so the text can never close the script element.
          __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c'),
        }}
      />
    </>
  );
}
