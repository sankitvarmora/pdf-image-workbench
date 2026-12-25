import { Faq } from '@/components/faq';
import { JsonLd } from '@/components/json-ld';
import { LanguageLink } from '@/components/language-link';
import { categoryClasses } from '@/lib/category-classes';
import type { Language } from '@/lib/i18n/translate';
import { translatorFor } from '@/lib/i18n/translator';
import { contentOf } from '@/lib/tool-content';
import { toolSchema } from '@/lib/tool-schema';
import type { Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

/** The how-to steps and FAQ below a tool, from lib/tool-content.ts. A Server Component. */
export function ToolSeo({ tool, language = 'en' }: { tool: Tool; language?: Language }) {
  const content = contentOf(tool.slug, language);
  const { howTo, faq } = content;

  return (
    <>
      <section aria-labelledby="how-to" className="bg-sunken">
        <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
          {/* From 768px up, this link is at the top of the page. */}
          <LanguageLink tool={tool} language={language} className="mb-8 text-primary md:hidden" />
          <h2 id="how-to" className="text-h3 md:text-h2">
            {howTo.title}
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:mt-10 lg:grid-cols-4">
            {howTo.steps.map((step, index) => (
              <li key={step.title} className="border-t-2 border-ink pt-5">
                <span
                  aria-hidden="true"
                  className={cn('heading block text-h1', categoryClasses[tool.category].text)}
                >
                  {index + 1}
                </span>
                <h3 className="mt-3 text-h4">{step.title}</h3>
                <p className="mt-1.5 text-body text-ink-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Faq title={faq.title} items={faq.items} />

      <JsonLd data={toolSchema(tool, content, language, translatorFor(language))} />
    </>
  );
}
