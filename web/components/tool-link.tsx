'use client';

import Link from 'next/link';
import { CategoryTile } from '@/components/category-tile';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import { toolHref, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const rowClasses =
  'flex min-h-15 items-center gap-3 rounded-md border border-line p-2 font-semibold';

/** A small row for one tool, in a list of suggestions. */
export function ToolLink({
  tool,
  onNavigate,
  disabled = false,
}: {
  tool: Tool;
  /** Runs when the link opens in this tab, just before the page changes. */
  onNavigate?: () => void;
  /** For a tool that isn't ready. Shows "Not ready yet" in place of a link. */
  disabled?: boolean;
}) {
  const { language, t } = useLanguage();
  const tile = (
    <CategoryTile
      category={tool.category}
      icon={tool.icon}
      className={cn('size-11 [&_svg]:size-6', disabled && 'bg-control')}
    />
  );
  if (disabled) {
    return (
      <div className={cn(rowClasses, 'bg-disabled text-disabled-ink')}>
        {tile}
        <span>
          {t(tool.name)}
          <span className="block text-small font-normal">{t('Not ready yet')}</span>
        </span>
      </div>
    );
  }
  return (
    <Link
      href={toolHref(tool, language)}
      onNavigate={onNavigate}
      className={cn(
        rowClasses,
        'bg-surface inset-ring inset-ring-transparent transition-colors duration-120',
        categoryClasses[tool.category].card,
      )}
    >
      {tile}
      {t(tool.name)}
    </Link>
  );
}
