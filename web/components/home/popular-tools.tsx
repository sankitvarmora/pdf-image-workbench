import Link from 'next/link';
import { CategoryTile } from '@/components/category-tile';
import { categoryClasses } from '@/lib/category-classes';
import { popularTools, toolHref } from '@/lib/tools';
import { cn } from '@/lib/utils';

export function PopularTools() {
  return (
    <section aria-labelledby="popular">
      <h2 id="popular" className="text-title">
        Popular tools
      </h2>
      {/* Each cell draws its right and bottom line. The list draws the top and left. */}
      <ul className="mt-5 grid grid-cols-2 border-t border-l border-line sm:grid-cols-3 xl:grid-cols-6">
        {popularTools.map((tool) => (
          <li key={tool.slug} className="border-r border-b border-line">
            <Link
              href={toolHref(tool)}
              className={cn(
                'flex h-full flex-col items-start gap-3.5 bg-surface p-4 font-semibold transition-colors duration-120 focus-visible:relative sm:flex-row sm:items-center xl:min-h-20',
                categoryClasses[tool.category].row,
              )}
            >
              <CategoryTile
                category={tool.category}
                icon={tool.icon}
                className="size-11 [&_svg]:size-6"
              />
              {tool.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
