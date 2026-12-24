import type { Metadata } from 'next';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button-variants';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
      <h1 className="text-h2 md:text-h1">Page not found</h1>
      <p className="mt-4 mb-8 text-body-lg text-ink-muted">
        This address doesn&apos;t lead anywhere. Check it, or pick a tool instead.
      </p>
      <Link href="/tools" className={buttonVariants()}>
        See all tools
      </Link>
    </div>
  );
}
