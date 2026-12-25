import type { Metadata } from 'next';
import { SiteDocument } from '@/components/layout/site-document';
import { NotFoundMessage } from '@/components/not-found-message';
import { siteName } from '@/lib/site';

export const metadata: Metadata = { title: `Page not found | ${siteName}` };

/** Any address with no route. It has its own document, because there are two root layouts. */
export default function GlobalNotFound() {
  return (
    <SiteDocument language="en">
      <NotFoundMessage />
    </SiteDocument>
  );
}
