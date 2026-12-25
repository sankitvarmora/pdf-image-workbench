import { Languages } from 'lucide-react';
import type { Language } from '@/lib/i18n/translate';
import { toolHref, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const other = {
  en: { language: 'hi', label: 'हिन्दी में देखें' },
  hi: { language: 'en', label: 'View in English' },
} as const;

/** Goes to a live tool's page in the other language. A real link, so search engines follow it. */
export function LanguageLink({
  tool,
  language,
  className,
}: {
  tool: Tool;
  /** The language of the page it's on. */
  language: Language;
  className?: string;
}) {
  const target = other[language];
  return (
    // Not a Next.js Link: the other language has its own layout, so the whole page loads.
    <a
      href={toolHref(tool, target.language)}
      hrefLang={target.language}
      lang={target.language}
      className={cn(
        'inline-flex min-h-touch items-center gap-2 font-semibold underline underline-offset-4',
        className,
      )}
    >
      <Languages aria-hidden="true" className="size-5" />
      {target.label}
    </a>
  );
}
