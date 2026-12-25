// The guides, newest first. The text of each one is in content/blog/<slug>.mdx.

export interface Post {
  slug: string;
  /** The heading of the page. */
  title: string;
  /** For search results, up to 48 characters. The site's name is added after it. */
  seoTitle: string;
  /** Under the heading, in the list of guides and in search results. */
  description: string;
  /** The day it was published, such as 2026-12-25. */
  date: string;
  /** Set it when the facts in the guide were changed or checked again. */
  updated?: string;
  /** Slugs of live tools that help with this. They show under the text. */
  tools: readonly string[];
}

export const posts: readonly Post[] = [
  {
    slug: 'compress-pdf-under-100kb',
    title: 'How to compress a PDF under 100 KB',
    seoTitle: 'How to compress a PDF under 100 KB, free',
    description:
      'Get a PDF under the 100 KB limit of a form, without paying or signing up. And what to do when it still doesn’t fit.',
    date: '2026-12-25',
    tools: ['compress-pdf', 'merge-pdf'],
  },
  {
    slug: 'resize-photo-for-ssc-form',
    title: 'How to resize a photo and signature for an SSC form',
    seoTitle: 'Resize photo and signature for SSC form',
    description:
      'What SSC asks for now, why you may not need a photo file at all, and how to get a signature to 10–20 KB with apps you already have.',
    date: '2026-12-25',
    tools: ['compress-pdf', 'word-to-pdf'],
  },
];

export function getPost(slug: string): Post | undefined {
  return posts.find((post) => post.slug === slug);
}

export function postHref(post: Post): `/${string}` {
  return `/blog/${post.slug}`;
}

/** Such as "25 December 2026", the same on the server and in the browser. */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(date),
  );
}
