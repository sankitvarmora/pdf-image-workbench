'use client';

import { useMemo, type ReactNode } from 'react';
import { hindi } from './hi';
import { createTranslate } from './translate';
import { LanguageProvider } from './use-language';

/** Import this only from the Hindi layout, so English pages don't load the translations. */
export function HindiProvider({ children }: { children: ReactNode }) {
  const t = useMemo(() => createTranslate(hindi), []);
  return (
    <LanguageProvider language="hi" t={t}>
      {children}
    </LanguageProvider>
  );
}
