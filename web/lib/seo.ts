import type { Metadata } from 'next';
import type { Language } from './i18n/translate';
import { siteName } from './site';

// Addresses and metadata for search engines and link previews.

/** Set when you build the site. Without it, search engines are kept out. See app/robots.ts. */
const publicUrl = process.env.NEXT_PUBLIC_SITE_URL || undefined;
export const isPublicSite = publicUrl !== undefined;
export const siteUrl = new URL(publicUrl ?? 'http://localhost:3000').origin;

export type Path = `/${string}`;

export function absoluteUrl(path: Path): string {
  return path === '/' ? siteUrl : siteUrl + path;
}

/** The same for every page. Pages add theirs with `pageMetadata`. */
export const siteMetadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s | ${siteName}` },
};

/** The addresses of a page in each language. English is also for everyone else. */
export function languageUrls(paths: Record<Language, Path>): Record<string, string> {
  return {
    en: absoluteUrl(paths.en),
    hi: absoluteUrl(paths.hi),
    'x-default': absoluteUrl(paths.en),
  };
}

const imageSize = { width: 1200, height: 630 };
const locales: Record<Language, string> = { en: 'en_IN', hi: 'hi_IN' };

/** The preview pictures, made by scripts/make-og-images.mjs. */
export function ogImagePath(name: string, language: Language = 'en'): Path {
  return `/og/${language}/${name}.png`;
}

/**
 * Everything a page needs in its head. Next.js replaces nested fields such as `openGraph`
 * instead of merging them, so always set them here, together.
 */
export function pageMetadata({
  title,
  absoluteTitle = false,
  description,
  path,
  image,
  language = 'en',
  translations,
  published,
}: {
  title: string;
  /** Leaves out the site's name after the title. */
  absoluteTitle?: boolean;
  description: string;
  path: Path;
  /** Name of the picture in public/og/<language>/. */
  image: string;
  language?: Language;
  /** This page's address in each language, when it has more than one. */
  translations?: Record<Language, Path>;
  /** Set for a guide: the date, such as 2026-12-25. */
  published?: string;
}): Metadata {
  const picture = { url: ogImagePath(image, language), ...imageSize, alt: title };
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical: absoluteUrl(path),
      languages: translations && languageUrls(translations),
    },
    openGraph: {
      ...(published ? { type: 'article', publishedTime: published } : { type: 'website' }),
      siteName,
      title,
      description,
      url: absoluteUrl(path),
      locale: locales[language],
      alternateLocale: translations && locales[language === 'en' ? 'hi' : 'en'],
      images: [picture],
    },
    twitter: { card: 'summary_large_image', title, description, images: [picture] },
  };
}
