import type { MetadataRoute } from 'next';
import { absoluteUrl, isPublicSite } from '@/lib/seo';

/** Test copies of the site have no public address, and stay out of search. */
export default function robots(): MetadataRoute.Robots {
  if (!isPublicSite) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    // Pages that aren't ready say `noindex` themselves, which works only if they can be read.
    rules: { userAgent: '*', allow: '/' },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
