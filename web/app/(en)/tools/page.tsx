import { Suspense } from 'react';
import { ToolsBrowser } from '@/components/tools-browser';
import { ToolsFromUrl } from '@/components/tools-from-url';
import { pageMetadata } from '@/lib/seo';
import { tools } from '@/lib/tools';

export const metadata = pageMetadata({
  title: 'All PDF and image tools: free, no signup',
  description:
    'Find a tool to merge, compress, convert or read PDFs. All free, with no signup. More tools for PDFs and images are on the way.',
  // Also for addresses with a search or a category, which show the same list.
  path: '/tools',
  image: 'tools',
});

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <h1 className="text-h2 md:text-h1">All tools</h1>
      <p className="mt-3 mb-8 text-body-lg text-ink-muted">
        {tools.length} tools for PDFs and images.
      </p>
      <Suspense fallback={<ToolsBrowser search groupHeading="h2" />}>
        <ToolsFromUrl />
      </Suspense>
    </div>
  );
}
