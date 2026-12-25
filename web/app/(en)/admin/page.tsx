import type { Metadata } from 'next';
import { AdminStatus } from './admin-status';

// Not in the sitemap, and nothing links here. The API checks the key.
export const metadata: Metadata = { title: 'Server status', robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="mx-auto max-w-page px-5 py-12 md:px-8 lg:px-16 lg:py-16">
      <h1 className="text-h2 md:text-h1">Server status</h1>
      <p className="mt-3 mb-8 text-body-lg text-ink-muted">
        What the tools on our server do, and what they cost.
      </p>
      <AdminStatus />
    </div>
  );
}
