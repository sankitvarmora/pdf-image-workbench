import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sitemap from '../app/sitemap';
import { posts } from './blog';
import { languages } from './i18n/translate';
import { ogImagePath } from './seo';
import { siteName } from './site';
import { contentOf, toolMetadata } from './tool-content';
import { getTool, liveTools, toolHref, tools } from './tools';

const web = new URL('../', import.meta.url);
const exists = (path: string) => existsSync(new URL(path, web));
const longest = 60 - ` | ${siteName}`.length;

describe.each(languages)('tool pages in "%s"', (language) => {
  const pages = liveTools.map((tool) => ({ tool, content: contentOf(tool.slug, language) }));

  it('have their own title and description', () => {
    const titles = pages.map(({ content }) => content.seo.title);
    const descriptions = pages.map(({ content }) => content.seo.description);
    expect(new Set(titles).size).toBe(pages.length);
    expect(new Set(descriptions).size).toBe(pages.length);
    for (const title of titles) {
      expect(title).toMatch(language === 'hi' ? /: फ़्री, बिना साइनअप$/ : /: free, no signup$/);
      expect(title.length, title).toBeLessThanOrEqual(longest);
    }
    for (const text of descriptions) expect(text.length, text).toBeLessThanOrEqual(170);
  });

  it('have a page and a preview picture', () => {
    for (const { tool } of pages) {
      const folder = language === 'hi' ? 'app/(hi)/hi' : 'app/(en)';
      const page = `${folder}/${tool.slug}/page.tsx`;
      expect(exists(page), page).toBe(true);
      expect(readFileSync(new URL(page, web), 'utf8')).toContain(
        language === 'hi' ? `toolMetadata('${tool.slug}', 'hi')` : `toolMetadata('${tool.slug}')`,
      );
      expect(exists(`public${ogImagePath(tool.slug, language)}`), tool.slug).toBe(true);
    }
  });

  it('point to both languages', () => {
    const { alternates } = toolMetadata('merge-pdf', language);
    expect(alternates?.canonical).toMatch(language === 'hi' ? /\/hi\/merge-pdf$/ : /0\/merge-pdf$/);
    expect(Object.keys(alternates?.languages ?? {})).toEqual(['en', 'hi', 'x-default']);
  });
});

it('gives both languages the same steps and questions', () => {
  for (const { slug } of liveTools) {
    const [en, hi] = languages.map((language) => contentOf(slug, language));
    expect(hi.howTo.steps, slug).toHaveLength(en.howTo.steps.length);
    expect(hi.faq.items, slug).toHaveLength(en.faq.items.length);
  }
});

it('lists every live page in the sitemap, and no planned one', () => {
  const urls = sitemap().map(({ url }) => new URL(url).pathname);
  expect(new Set(urls).size).toBe(urls.length);
  for (const tool of liveTools) {
    expect(urls).toContain(toolHref(tool));
    expect(urls).toContain(toolHref(tool, 'hi'));
  }
  for (const tool of tools.filter(({ status }) => status === 'planned')) {
    expect(urls).not.toContain(toolHref(tool));
  }
});

it('lists every guide, with a short title, a picture and live tools', () => {
  const files = readdirSync(new URL('content/blog/', web));
  expect(files.sort()).toEqual(posts.map((post) => `${post.slug}.mdx`).sort());
  for (const post of posts) {
    expect(post.seoTitle.length, post.slug).toBeLessThanOrEqual(longest);
    expect(post.description.length, post.slug).toBeLessThanOrEqual(170);
    expect(exists(`public${ogImagePath(post.slug)}`), post.slug).toBe(true);
    for (const slug of post.tools) expect(getTool(slug).status, slug).toBe('live');
  }
});
