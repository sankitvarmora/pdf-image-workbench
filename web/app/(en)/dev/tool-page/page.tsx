import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolSeo } from '@/components/tool-page/tool-seo';
import { getTool } from '@/lib/tools';
import { DummyTool } from './dummy-tool';

export const metadata: Metadata = { title: 'Tool page', robots: { index: false } };

/** Tries out ToolPage with a tool that does nothing. Production returns a 404. */
export default function DummyToolPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <>
      <DummyTool />
      <ToolSeo tool={getTool('merge-pdf')} />
    </>
  );
}
