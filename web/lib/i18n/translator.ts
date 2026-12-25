import { hindi } from './hi';
import { asIs, createTranslate, type Language, type Translate } from './translate';

const translators: Record<Language, Translate> = { en: asIs, hi: createTranslate(hindi) };

/** For Server Components only: it brings every translation with it. */
export function translatorFor(language: Language): Translate {
  return translators[language];
}
