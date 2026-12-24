import type { LucideIcon } from 'lucide-react';
import { categoryClasses } from '@/lib/category-classes';
import type { CategoryId } from '@/lib/tools';
import { cn } from '@/lib/utils';

export function CategoryTile({
  category,
  icon: Icon,
  className,
}: {
  category: CategoryId;
  icon: LucideIcon;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'flex size-13 flex-none items-center justify-center rounded-sm text-on-category [&_svg]:size-6.5',
        categoryClasses[category].fill,
        className,
      )}
    >
      <Icon aria-hidden="true" />
    </span>
  );
}
