import type { Metadata } from 'next';
import { NotFoundMessage } from '@/components/not-found-message';

export const metadata: Metadata = { title: 'Page not found' };

// For `notFound()` in an English page. Addresses with no route get global-not-found.tsx.
export default function NotFound() {
  return <NotFoundMessage />;
}
