'use client';

import { Search } from 'lucide-react';
import Form from 'next/form';
import { useRouter } from 'next/navigation';
import { useId, useState, type KeyboardEvent } from 'react';
import { CategoryTile } from '@/components/category-tile';
import { categoryClasses } from '@/lib/category-classes';
import { searchTools, toolHref, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const maxResults = 6;

/** The home page search. Suggests tools while typing. Enter alone lists every match. */
export function ToolSearch() {
  const id = useId();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const results = query.trim() ? searchTools(query).slice(0, maxResults) : [];
  const showPanel = open && query.trim() !== '';
  const showList = showPanel && results.length > 0;
  const optionId = (index: number) => `${id}-option-${index}`;

  function openTool(tool: Tool) {
    // Next.js keeps this page's state, so close the list for when the person comes back.
    setOpen(false);
    setActiveIndex(-1);
    router.push(toolHref(tool));
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && showPanel) {
      // Keeps the browser from also clearing the field.
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && results.length > 0) {
      event.preventDefault();
      setOpen(true);
      // One extra stop, at -1, for the field itself.
      const stops = results.length + 1;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex(((activeIndex + 1 + step + stops) % stops) - 1);
    } else if (event.key === 'Enter' && showList && activeIndex >= 0) {
      event.preventDefault();
      openTool(results[activeIndex]);
    }
  }

  return (
    <Form
      action="/tools"
      role="search"
      aria-label="Search the tools"
      className="relative"
      onSubmit={() => setOpen(false)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={`${id}-input`} className="block font-semibold">
        Or search for a tool
      </label>
      <div className="mt-2 flex h-15 items-center gap-3 rounded-sm bg-surface px-5 text-ink outline-offset-3 outline-marker focus-within:outline-3">
        <Search aria-hidden="true" className="size-6 text-primary" />
        <input
          id={`${id}-input`}
          type="search"
          name="q"
          autoComplete="off"
          placeholder="Try merge, resize or Word"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={showList && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-body-lg outline-none placeholder:text-ink-muted"
        />
      </div>

      <div
        hidden={!showPanel}
        // Keeps focus in the field while pressing a result.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute inset-x-0 top-full z-20 mt-2 rounded-md bg-surface text-ink shadow-overlay"
      >
        <ul id={`${id}-list`} role="listbox" aria-label="Tools" hidden={!showList} className="py-2">
          {results.map((tool, index) => (
            <li
              key={tool.slug}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              onClick={() => openTool(tool)}
              className={cn(
                'flex min-h-14 cursor-pointer items-center gap-4 px-4 py-2',
                categoryClasses[tool.category].row,
                index === activeIndex && 'bg-sunken',
              )}
            >
              <CategoryTile
                category={tool.category}
                icon={tool.icon}
                className="size-10 [&_svg]:size-5"
              />
              <span className="min-w-0">
                <span className="block font-semibold">{tool.name}</span>
                <span className="block truncate text-small text-ink-muted">{tool.description}</span>
              </span>
            </li>
          ))}
        </ul>
        {results.length === 0 && <p className="p-4 text-ink-muted">No tools match that.</p>}
      </div>
      <p role="status" className="sr-only">
        {showPanel && (results.length === 1 ? '1 tool found' : `${results.length} tools found`)}
      </p>
    </Form>
  );
}
