import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CategoryTile } from '@/components/category-tile';
import { buttonVariants } from '@/components/ui/button-variants';
import { sitePages } from '@/lib/site';
import { tools } from '@/lib/tools';

// "Not ready yet" page for planned tools and unbuilt site pages. A page with its own
// folder in app/ takes priority over this route.

const plannedTools = tools.filter((tool) => tool.status === 'planned');

export function generateStaticParams() {
  return [...plannedTools, ...sitePages].map(({ slug }) => ({ slug }));
}

function findPage(slug: string) {
  const tool = plannedTools.find((item) => item.slug === slug);
  const name = tool?.name ?? sitePages.find((page) => page.slug === slug)?.label;
  return name ? { name, tool } : undefined;
}

export async function generateMetadata({ params }: PageProps<'/[slug]'>): Promise<Metadata> {
  const page = findPage((await params).slug);
  return { title: page?.name ?? 'Page not found', robots: { index: false } };
}

export default async function NotReadyPage({ params }: PageProps<'/[slug]'>) {
  const page = findPage((await params).slug);
  if (!page) notFound();
  return (
    <div className="mx-auto max-w-page px-5 py-16 md:px-8 lg:px-16 lg:py-24">
      {page.tool && (
        <CategoryTile category={page.tool.category} icon={page.tool.icon} className="mb-6" />
      )}
      <h1 className="text-h2 md:text-h1">{page.name}</h1>
      <p className="mt-4 mb-8 text-body-lg text-ink-muted">
        {page.tool && `${page.tool.description}. `}
        {page.tool ? "This tool isn't ready yet." : "This page isn't ready yet."}
      </p>
      <Link href="/tools" className={buttonVariants()}>
        See all tools
      </Link>
    </div>
  );
}
