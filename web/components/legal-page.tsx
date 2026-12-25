import type { Metadata } from 'next';
import type { ComponentType, ReactNode } from 'react';
import { getLegalPage, legalReviewed, type LegalPage as Page } from '@/lib/legal';
import { pageMetadata } from '@/lib/seo';

export function legalMetadata(slug: Page['slug']): Metadata {
  const { title, description } = getLegalPage(slug);
  return {
    ...pageMetadata({ title, description, path: `/${slug}`, image: 'home' }),
    ...(!legalReviewed && { robots: { index: false } }),
  };
}

/** One column of text, like a guide. Shows a warning until the text has been reviewed. */
export function LegalPage({ slug, Text }: { slug: Page['slug']; Text: ComponentType }) {
  return (
    <article className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <div className="max-w-180">
        {!legalReviewed && (
          <p className="mb-8 rounded-md border border-warning bg-warning-tint p-4">
            <strong className="font-semibold">Draft, not in force.</strong> This text hasn’t been
            reviewed yet. Words in [BRACKETS] are still missing.
          </p>
        )}
        <h1 className="text-h2 md:text-h1">{getLegalPage(slug).title}</h1>
        <Text />
      </div>
    </article>
  );
}

/** For the MDX text: shows a part only if it is true of how this site was built. */
export function When({ is, children }: { is: boolean; children: ReactNode }) {
  return is ? children : null;
}
