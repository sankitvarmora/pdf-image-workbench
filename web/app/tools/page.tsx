import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ToolsBrowser } from '@/components/tools-browser';
import { ToolsFromUrl } from '@/components/tools-from-url';
import { tools } from '@/lib/tools';

export const metadata: Metadata = {
  title: 'All tools',
  description: 'Every PDF and image tool on Papertuck.',
};

export default function ToolsPage() {
  return (
    <div className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <h1 className="text-h2 md:text-h1">All tools</h1>
      <p className="mt-3 mb-8 text-body-lg text-ink-muted">
        {tools.length} tools for PDFs and images.
      </p>
      <Suspense fallback={<ToolsBrowser search />}>
        <ToolsFromUrl />
      </Suspense>
    </div>
  );
}
