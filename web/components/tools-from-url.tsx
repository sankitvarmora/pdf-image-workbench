'use client';

import { useSearchParams } from 'next/navigation';
import { ToolsBrowser } from '@/components/tools-browser';
import { isCategoryId } from '@/lib/tools';

/** Starts the tools list from `?q=` and `?category=`. Needs a Suspense boundary. */
export function ToolsFromUrl() {
  const params = useSearchParams();
  const category = params.get('category');
  return (
    <ToolsBrowser
      // Start over when a link or the navbar search changes the URL.
      key={params.toString()}
      search
      groupHeading="h2"
      initialQuery={params.get('q') ?? ''}
      initialCategory={isCategoryId(category) ? category : 'all'}
    />
  );
}
