import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { legalPages, legalReviewed } from './legal';
import { footerPages } from './site';
import { browserTools, liveTools, serverTools } from './tools';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('about, privacy and terms', () => {
  it('each have a text, a page and a link in the footer', () => {
    const slugs = legalPages.map(({ slug }) => slug);
    const files = readdirSync(new URL('../content/legal/', import.meta.url));
    expect(files.sort()).toEqual(slugs.map((slug) => `${slug}.mdx`).sort());
    for (const { slug, description } of legalPages) {
      expect(read(`app/(en)/${slug}/page.tsx`)).toContain(`legalMetadata('${slug}')`);
      expect(footerPages.map((page) => page.slug)).toContain(slug);
      expect(description.length).toBeLessThanOrEqual(170);
    }
  });

  it('are published only when nothing is missing', () => {
    // [BRACKETS] in capitals. Links have small letters.
    const missing = legalPages.flatMap(
      ({ slug }) => read(`content/legal/${slug}.mdx`).match(/\[[A-Z]{2}[^\]]*\]/g) ?? [],
    );
    if (legalReviewed) expect(missing).toEqual([]);
    const urls = sitemap().map(({ url }) => new URL(url).pathname);
    for (const { slug } of legalPages) expect(urls.includes(`/${slug}`)).toBe(legalReviewed);
  });

  it('list every live tool as one of the two kinds', () => {
    expect([...browserTools, ...serverTools].map(({ slug }) => slug).sort()).toEqual(
      liveTools.map(({ slug }) => slug).sort(),
    );
  });
});
