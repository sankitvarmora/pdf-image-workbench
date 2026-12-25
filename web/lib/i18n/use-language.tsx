'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { asIs, type Language, type Translate } from './translate';

interface LanguageValue {
  language: Language;
  t: Translate;
}

// English is the default, so English pages load no translations.
const LanguageContext = createContext<LanguageValue>({ language: 'en', t: asIs });

export function LanguageProvider({
  children,
  ...value
}: LanguageValue & {
  children: ReactNode;
}) {
  return <LanguageContext value={value}>{children}</LanguageContext>;
}

/** The page's language, for Client Components. Server Components use `translatorFor`. */
export function useLanguage(): LanguageValue {
  return useContext(LanguageContext);
}
