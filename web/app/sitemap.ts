import type { MetadataRoute } from 'next';
import { postHref, posts } from '@/lib/blog';
import { legalPages, legalReviewed } from '@/lib/legal';
import { languages } from '@/lib/i18n/translate';
import { absoluteUrl, languageUrls } from '@/lib/seo';
import { liveTools, toolHref } from '@/lib/tools';

/** Every page that search engines may show. Planned tools are left out until they're live. */
export default function sitemap(): MetadataRoute.Sitemap {
  const toolPages = liveTools.flatMap((tool) => {
    const paths = { en: toolHref(tool), hi: toolHref(tool, 'hi') };
    return languages.map((language) => ({
      url: absoluteUrl(paths[language]),
      alternates: { languages: languageUrls(paths) },
    }));
  });
  return [
    { url: absoluteUrl('/') },
    { url: absoluteUrl('/tools') },
    ...toolPages,
    { url: absoluteUrl('/blog') },
    ...(legalReviewed ? legalPages.map(({ slug }) => ({ url: absoluteUrl(`/${slug}`) })) : []),
    ...posts.map((post) => ({
      url: absoluteUrl(postHref(post)),
      lastModified: post.updated ?? post.date,
    })),
  ];
}
