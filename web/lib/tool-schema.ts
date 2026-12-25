import type { Language, Translate } from './i18n/translate';
import { absoluteUrl, ogImagePath, type Path } from './seo';
import type { ToolContent } from './tool-content';
import { toolHref, toolIntro, type Tool } from './tools';

/** The place of a page in the site, for search results. */
export function breadcrumbSchema(items: readonly { name: string; path: Path }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: absoluteUrl(path),
    })),
  };
}

/** Structured data for a tool's page. It repeats only what the page shows. */
export function toolSchema(
  tool: Tool,
  { howTo, faq }: ToolContent,
  language: Language,
  t: Translate,
) {
  const path = toolHref(tool, language);
  const url = absoluteUrl(path);
  return {
    '@graph': [
      {
        '@type': 'WebApplication',
        name: t(tool.name),
        description: t(toolIntro(tool)),
        url,
        inLanguage: language,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      },
      {
        '@type': 'HowTo',
        name: howTo.title,
        inLanguage: language,
        image: absoluteUrl(ogImagePath(tool.slug, language)),
        step: howTo.steps.map((step, index) => ({
          '@type': 'HowToStep',
          position: index + 1,
          name: step.title,
          text: step.text,
          url: `${url}#how-to`,
        })),
      },
      {
        '@type': 'FAQPage',
        inLanguage: language,
        mainEntity: faq.items.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
      breadcrumbSchema([
        { name: t('PDF and image tools'), path: '/tools' },
        { name: t(tool.name), path },
      ]),
    ],
  };
}
