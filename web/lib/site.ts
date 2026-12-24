export const siteName = 'Papertuck';
export const copyrightYear = 2026;

export interface SitePage {
  label: string;
  slug: string;
}

const pricing: SitePage = { label: 'Pricing', slug: 'pricing' };
const privacy: SitePage = { label: 'Privacy', slug: 'privacy' };
const guides: SitePage = { label: 'Guides', slug: 'blog' };
const terms: SitePage = { label: 'Terms', slug: 'terms' };
const help: SitePage = { label: 'Help', slug: 'help' };
const contact: SitePage = { label: 'Contact', slug: 'contact' };
const signIn: SitePage = { label: 'Sign in', slug: 'login' };

export const navPages: readonly SitePage[] = [pricing, privacy, help];
export const footerPages: readonly SitePage[] = [pricing, privacy, guides, terms, help, contact];

/**
 * Pages the layout links to that aren't built. `app/[slug]` shows "not ready yet" for each.
 * Remove a page from this list once it has its own route.
 */
export const sitePages: readonly SitePage[] = [...footerPages, signIn];
