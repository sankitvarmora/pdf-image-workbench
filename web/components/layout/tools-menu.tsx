'use client';

import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import Form from 'next/form';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import { categories, toolHref, tools, toolsInCategory } from '@/lib/tools';
import { cn } from '@/lib/utils';

/** The Tools button and its mega menu. The panel is placed against the site header. */
export function ToolsMenu() {
  const { language, t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div
      ref={rootRef}
      onBlur={(event) => {
        // Close when Tab moves past the menu. A press on empty space has no related target.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={cn(
          'flex h-12 cursor-pointer items-center gap-2 border-b-3 px-5 pt-0.75 font-semibold transition-colors duration-120 hover:bg-sunken',
          open ? 'border-primary' : 'border-transparent',
        )}
      >
        {t('Tools')}
        <ChevronDown aria-hidden="true" className={cn('size-5', open && 'rotate-180')} />
      </button>

      <div
        id={id}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto bg-surface shadow-overlay"
      >
        <div className="grid grid-cols-4">
          {categories.map((category) => (
            <div key={category.id} className="border-line not-first:border-l">
              <h2
                className={cn(
                  'flex items-center gap-3 px-5 py-4 text-h4 text-on-category',
                  categoryClasses[category.id].fill,
                )}
              >
                <category.icon aria-hidden="true" className="size-6" />
                {t(category.name)}
              </h2>
              <ul className="py-2">
                {toolsInCategory(category.id).map((tool) => (
                  <li key={tool.slug}>
                    <Link
                      href={toolHref(tool, language)}
                      onClick={close}
                      className={cn(
                        'group flex min-h-12 items-center gap-3 px-5 -outline-offset-3',
                        categoryClasses[category.id].row,
                      )}
                    >
                      <tool.icon
                        aria-hidden="true"
                        className={cn('size-5', categoryClasses[category.id].text)}
                      />
                      <span className="flex-1">{t(tool.name)}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className={cn(
                          'size-5 opacity-0 group-hover:opacity-100',
                          categoryClasses[category.id].text,
                        )}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-line bg-sunken px-5 py-4">
          <Form
            action="/tools"
            role="search"
            aria-label={t('Find a tool')}
            onSubmit={close}
            className="w-full max-w-md"
          >
            <label className="flex h-12 items-center gap-3 rounded-sm border border-control bg-surface px-3.5 inset-ring inset-ring-transparent focus-within:border-primary focus-within:inset-ring-primary hover:border-ink">
              <Search aria-hidden="true" className="size-5 text-primary" />
              <span className="sr-only">{t('Find a tool')}</span>
              <input
                type="search"
                name="q"
                placeholder={t('Find a tool')}
                className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-muted"
              />
            </label>
          </Form>
          <Link
            href="/tools"
            onClick={close}
            className="flex min-h-touch flex-none items-center gap-2 font-semibold text-primary hover:text-primary-hover"
          >
            {t(`See all ${tools.length} tools`)}
            <ArrowRight aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
