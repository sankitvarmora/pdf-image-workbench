import { ArrowRight, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { CategoryTile } from '@/components/category-tile';
import { Spinner } from '@/components/ui/spinner';
import { categoryClasses } from '@/lib/category-classes';
import { toolHref, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

export type ToolCardState = 'default' | 'disabled' | 'loading' | 'error';

const stateMessages: Record<Exclude<ToolCardState, 'default'>, string> = {
  disabled: "This browser can't run it",
  loading: 'Opening the tool',
  error: "Didn't open. Try again",
};

/** A card from 640px up. Below that, a compact row that stacks into one bordered list. */
export function ToolCard({ tool, state = 'default' }: { tool: Tool; state?: ToolCardState }) {
  const classes = categoryClasses[tool.category];
  const className = cn(
    'group relative flex items-center gap-4 border border-line bg-surface p-4 inset-ring inset-ring-transparent transition-colors duration-120 max-sm:-mt-px sm:h-full sm:flex-col sm:items-start sm:gap-5 sm:rounded-md sm:p-6',
    state === 'disabled' && 'cursor-not-allowed bg-disabled',
    state === 'error' && 'z-10 border-error inset-ring-error',
    state !== 'disabled' && 'hover:z-10',
    (state === 'default' || state === 'loading') && classes.card,
  );

  const content = (
    <>
      <CategoryTile
        category={tool.category}
        icon={tool.icon}
        className={cn('max-sm:size-11', state === 'disabled' && 'bg-control')}
      />
      <span className="min-w-0 flex-1">
        <span className={cn('heading block text-h4', state === 'disabled' && 'text-disabled-ink')}>
          {tool.name}
        </span>
        <span
          role={state === 'default' ? undefined : state === 'error' ? 'alert' : 'status'}
          className={cn(
            'block text-label text-ink-muted sm:mt-1',
            state === 'disabled' && 'text-disabled-ink',
            state === 'error' && 'text-error',
          )}
        >
          {state === 'default' ? tool.description : stateMessages[state]}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          'flex-none sm:absolute sm:top-6 sm:right-6 [&_svg]:size-6',
          state === 'default' && 'max-sm:hidden',
          classes.text,
        )}
      >
        {state === 'default' && (
          <ArrowRight className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        )}
        {state === 'loading' && <Spinner />}
        {state === 'error' && <RotateCw className="text-error" />}
      </span>
    </>
  );

  if (state === 'disabled') {
    return (
      <div aria-disabled="true" className={className}>
        {content}
      </div>
    );
  }
  return (
    <Link href={toolHref(tool)} aria-busy={state === 'loading' || undefined} className={className}>
      {content}
    </Link>
  );
}
