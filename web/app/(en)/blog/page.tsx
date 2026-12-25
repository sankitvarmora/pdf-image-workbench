import Link from 'next/link';
import { formatDate, postHref, posts } from '@/lib/blog';
import { pageMetadata } from '@/lib/seo';

const description = 'Short guides to PDFs and photos for forms, exams and office work in India.';

export const metadata = pageMetadata({
  title: 'Guides for PDFs and photos',
  description,
  path: '/blog',
  image: 'blog',
});

export default function BlogPage() {
  return (
    <div className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <h1 className="text-h2 md:text-h1">Guides</h1>
      <p className="mt-3 mb-8 text-body-lg text-ink-muted">{description}</p>
      <ul className="grid gap-4 md:grid-cols-2 lg:gap-5">
        {posts.map((post) => (
          <li key={post.slug}>
            <Link
              href={postHref(post)}
              className="flex h-full flex-col gap-3 rounded-md border border-line bg-surface p-6 inset-ring inset-ring-transparent transition-colors duration-120 hover:border-primary hover:bg-primary-wash hover:inset-ring-primary"
            >
              <h2 className="text-h4 md:text-title">{post.title}</h2>
              <p className="text-ink-muted">{post.description}</p>
              <time dateTime={post.date} className="mt-auto pt-2 text-label text-ink-muted">
                {formatDate(post.date)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
