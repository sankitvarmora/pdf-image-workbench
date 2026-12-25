import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Gallery } from './gallery';

export const metadata: Metadata = { title: 'Components', robots: { index: false } };

/** Every state of the shared components. Development only: production returns a 404. */
export default function ComponentsPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <Gallery />;
}
