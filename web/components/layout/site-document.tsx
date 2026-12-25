import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/ibm-plex-sans';
import { Fragment, type ComponentType, type ReactNode } from 'react';
import '@/app/globals.css';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import type { Language } from '@/lib/i18n/translate';
import { translatorFor } from '@/lib/i18n/translator';
import { themeScript } from '@/lib/theme';

/** The whole document around a page. Each language has a root layout that uses it. */
export function SiteDocument({
  language,
  Provider = Fragment,
  children,
}: {
  language: Language;
  /** Gives the translations to Client Components. English needs none. */
  Provider?: ComponentType<{ children: ReactNode }>;
  children: ReactNode;
}) {
  return (
    // The theme script sets data-theme before React hydrates.
    <html lang={language} suppressHydrationWarning>
      {/* The rule doesn't know that this component is the root layout. */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="group/body flex min-h-dvh flex-col antialiased">
        <Provider>
          <a
            href="#main"
            className="sr-only z-40 bg-surface px-5 py-3 font-semibold text-primary focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
          >
            {translatorFor(language)('Skip to content')}
          </a>
          <SiteHeader language={language} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <SiteFooter language={language} />
        </Provider>
      </body>
    </html>
  );
}
