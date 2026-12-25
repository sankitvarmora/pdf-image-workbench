import { ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ComponentType } from 'react';
import { JsonLd } from '@/components/json-ld';
import { ToolLinks } from '@/components/tool-links';
import { formatDate, getPost, postHref, posts, type Post } from '@/lib/blog';
import { absoluteUrl, ogImagePath, pageMetadata, siteUrl } from '@/lib/seo';
import { siteName } from '@/lib/site';
import { breadcrumbSchema } from '@/lib/tool-schema';

export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/blog/[slug]'>): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) return {};
  return pageMetadata({
    title: post.seoTitle,
    description: post.description,
    path: postHref(post),
    image: post.slug,
    published: post.date,
  });
}

export default async function PostPage({ params }: PageProps<'/blog/[slug]'>) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const { default: Text } = (await import(`@/content/blog/${post.slug}.mdx`)) as {
    default: ComponentType;
  };
  return (
    <article className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <div className="max-w-180">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center gap-2">
            <li>
              <Link
                href="/blog"
                className="flex min-h-touch items-center font-semibold text-primary underline underline-offset-4 hover:text-primary-hover"
              >
                Guides
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-4" />
            </li>
            <li className="text-ink-muted">
              <time dateTime={post.updated ?? post.date}>
                {post.updated && 'Updated '}
                {formatDate(post.updated ?? post.date)}
              </time>
            </li>
          </ol>
        </nav>
        <h1 className="mt-4 text-h2 md:text-h1">{post.title}</h1>
        <Text />
        <section aria-labelledby="tools" className="mt-12 border-t border-control pt-8">
          <h2 id="tools" className="text-h4">
            Tools for this
          </h2>
          <div className="mt-4">
            <ToolLinks slugs={post.tools} />
          </div>
        </section>
      </div>
      <JsonLd data={postSchema(post)} />
    </article>
  );
}

function postSchema(post: Post) {
  const url = absoluteUrl(postHref(post));
  const publisher = { '@type': 'Organization', name: siteName, url: siteUrl };
  return {
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.description,
        url,
        mainEntityOfPage: url,
        image: absoluteUrl(ogImagePath(post.slug)),
        inLanguage: 'en',
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        author: publisher,
        publisher,
      },
      breadcrumbSchema([
        { name: 'Guides', path: '/blog' },
        { name: post.title, path: postHref(post) },
      ]),
    ],
  };
}
