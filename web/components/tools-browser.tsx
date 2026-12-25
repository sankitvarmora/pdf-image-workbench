'use client';

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { ToolCard } from '@/components/tool-card';
import { Input } from '@/components/ui/input';
import { categoryClasses } from '@/lib/category-classes';
import {
  categories,
  searchTools,
  toolsInCategory,
  type Category,
  type CategoryId,
  type Tool,
} from '@/lib/tools';
import { cn } from '@/lib/utils';

type TabId = 'all' | CategoryId;

const tabs: readonly { id: TabId; name: string }[] = [{ id: 'all', name: 'All' }, ...categories];

// Matches Tailwind's `sm`, where the grid becomes a list.
const phoneQuery = '(width < 40rem)';

function subscribeToPhone(onChange: () => void) {
  const media = window.matchMedia(phoneQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

/** Tabs and the tools grid, with an optional search field. */
export function ToolsBrowser({
  search = false,
  initialQuery = '',
  initialCategory = 'all',
  phoneCategory = initialCategory,
  groupHeading = 'h3',
}: {
  search?: boolean;
  initialQuery?: string;
  initialCategory?: TabId;
  /** The tab open at first on phones, where the full list is long. */
  phoneCategory?: TabId;
  /** The level under the page's own heading for this list. */
  groupHeading?: 'h2' | 'h3';
}) {
  const id = useId();
  const [query, setQuery] = useState(initialQuery);
  const [chosen, setChosen] = useState<TabId>();
  const isPhone = useSyncExternalStore(
    subscribeToPhone,
    () => window.matchMedia(phoneQuery).matches,
    () => false,
  );
  const active = chosen ?? (isPhone ? phoneCategory : initialCategory);
  const tabRefs = useRef(new Map<TabId, HTMLButtonElement>());

  const matches = searchTools(query);
  const groups = categories
    .filter((category) => active === 'all' || category.id === active)
    .map((category) => ({ category, tools: toolsInCategory(category.id, matches) }))
    .filter((group) => group.tools.length > 0);
  const count = groups.reduce((total, group) => total + group.tools.length, 0);

  function handleKeyDown(event: KeyboardEvent) {
    const index = tabs.findIndex((tab) => tab.id === active);
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(tabs[next].id);
    tabRefs.current.get(tabs[next].id)?.focus();
  }

  return (
    <div>
      {search && (
        <div className="mb-8 max-w-xl">
          <Input
            type="search"
            label="Find a tool"
            placeholder="Try merge, resize or Word"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <p role="status" className="sr-only">
            {query && (count === 1 ? '1 tool found' : `${count} tools found`)}
          </p>
        </div>
      )}

      {/* The padding keeps focus rings from being cut off by the scroll box. */}
      <div className="-m-2 overflow-x-auto p-2">
        <div
          role="tablist"
          aria-label="Tool categories"
          onKeyDown={handleKeyDown}
          className="flex min-w-max border-b border-line"
        >
          {tabs.map((tab) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                ref={(node) => {
                  if (node) tabRefs.current.set(tab.id, node);
                  else tabRefs.current.delete(tab.id);
                }}
                type="button"
                role="tab"
                id={`${id}-${tab.id}`}
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setChosen(tab.id)}
                className={cn(
                  '-mb-px h-12 cursor-pointer border-b-3 px-3.5 font-semibold transition-colors duration-120 sm:px-5',
                  selected
                    ? 'border-primary text-ink'
                    : 'border-transparent text-ink-muted hover:border-control hover:bg-sunken hover:text-ink',
                )}
              >
                {tab.name}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${active}`}
        className="mt-8 space-y-8 sm:space-y-12"
      >
        {groups.map((group) => (
          <CategoryGroup key={group.category.id} heading={groupHeading} {...group} />
        ))}
        {groups.length === 0 && (
          <p className="text-body-lg text-ink-muted">
            No tools match that. Try another word, or choose All.
          </p>
        )}
      </div>
    </div>
  );
}

function CategoryGroup({
  category,
  tools,
  heading: Heading,
}: {
  category: Category;
  tools: readonly Tool[];
  heading: 'h2' | 'h3';
}) {
  const Icon = category.icon;
  return (
    <section
      aria-label={category.linkLabel}
      className="grid sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
    >
      <div
        className={cn(
          'flex items-center justify-between gap-4 rounded-t-md px-4 py-3.5 text-on-category sm:flex-col sm:items-start sm:rounded-md sm:p-6',
          categoryClasses[category.id].fill,
        )}
      >
        <Icon aria-hidden="true" className="size-6 max-sm:order-last sm:size-11" />
        <div>
          <Heading className="text-h4 sm:text-h2">{category.name}</Heading>
          <p className="mt-1 max-sm:hidden">{category.description}</p>
        </div>
      </div>
      <ul className="contents">
        {tools.map((tool) => (
          <li key={tool.slug}>
            <ToolCard tool={tool} />
          </li>
        ))}
      </ul>
    </section>
  );
}
