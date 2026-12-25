// The about, privacy and terms pages. The text of each one is in content/legal/<slug>.mdx.
// docs/LEGAL_REVIEW.md says which code each statement comes from, and what is still missing.

/**
 * Set to true only after a lawyer has reviewed the pages and every [BRACKET] is filled in.
 * Until then they say that they are drafts, and stay out of search engines.
 */
export const legalReviewed = false;

export interface LegalPage {
  slug: 'about' | 'privacy' | 'terms';
  /** The heading of the page, also its title in search results. */
  title: string;
  description: string;
}

export const legalPages: readonly LegalPage[] = [
  {
    slug: 'about',
    title: 'How your files are handled',
    description:
      'Which tools work in your browser, which ones upload your file, what happens to it on our server, and when it is deleted.',
  },
  {
    slug: 'privacy',
    title: 'Privacy policy',
    description:
      'What we handle when you use the site, why, for how long, and what we never collect. No accounts and no cookies.',
  },
  {
    slug: 'terms',
    title: 'Terms of use',
    description:
      'The rules for using our free PDF and image tools: your files, the limits, and what we can and can’t promise.',
  },
];

export function getLegalPage(slug: LegalPage['slug']): LegalPage {
  const page = legalPages.find((item) => item.slug === slug);
  if (!page) throw new Error(`No legal page "${slug}"`);
  return page;
}
