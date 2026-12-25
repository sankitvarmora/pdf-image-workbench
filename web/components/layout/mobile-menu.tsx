'use client';

import { ChevronDown, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChooseFileLink } from '@/components/layout/choose-file-link';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import { navPages } from '@/lib/site';
import { categories, toolHref, tools, toolsInCategory, type CategoryId } from '@/lib/tools';
import { cn } from '@/lib/utils';

export function MobileMenu() {
  const { language, t } = useLanguage();
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [openCategory, setOpenCategory] = useState<CategoryId | null>('pdf');

  const close = () => dialogRef.current?.close();

  useEffect(() => {
    // The full navbar takes over at 1024px. A hidden modal would still block the page.
    const desktop = window.matchMedia('(min-width: 64rem)');
    const handleChange = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener('change', handleChange);
    return () => desktop.removeEventListener('change', handleChange);
  }, []);

  return (
    <div className="lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('Open menu')}
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
        className="-mr-2.5 [&_svg]:size-6"
      >
        <Menu aria-hidden="true" />
      </Button>

      {/* showModal() keeps focus inside, closes on Escape and returns focus to the button.
          globals.css locks page scroll while it is open. */}
      <dialog
        ref={dialogRef}
        aria-label={t('Menu')}
        className="m-0 h-dvh max-h-none w-full max-w-none flex-col bg-surface text-ink open:flex"
      >
        <div className="flex h-17 flex-none items-center justify-between border-b border-line px-5">
          <Link
            href="/"
            onClick={close}
            aria-label={t('Papertuck home')}
            className="flex min-h-touch items-center"
          >
            <Logo />
          </Link>
          <div className="-mr-2.5 flex items-center gap-1">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('Close menu')}
              onClick={close}
              className="size-12 [&_svg]:size-6"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>

        <nav aria-label={t('Main')} className="flex-1 overflow-y-auto">
          {categories.map((category) => {
            const open = category.id === openCategory;
            const classes = categoryClasses[category.id];
            return (
              <div key={category.id} className="border-b border-line">
                <h2>
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${id}-${category.id}`}
                    onClick={() => setOpenCategory(open ? null : category.id)}
                    className={cn(
                      'flex h-15 w-full cursor-pointer items-center gap-3 px-5 text-left text-h4 -outline-offset-3',
                      open && ['text-on-category outline-on-category', classes.fill],
                    )}
                  >
                    <category.icon
                      aria-hidden="true"
                      className={cn('size-6', !open && classes.text)}
                    />
                    <span className="flex-1">{t(category.name)}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn('size-6', open && 'rotate-180')}
                    />
                  </button>
                </h2>
                <ul id={`${id}-${category.id}`} hidden={!open} className="py-2">
                  {toolsInCategory(category.id).map((tool) => (
                    <li key={tool.slug}>
                      <Link
                        href={toolHref(tool, language)}
                        onClick={close}
                        className={cn(
                          'flex min-h-12 items-center gap-3 px-5 -outline-offset-3',
                          classes.row,
                        )}
                      >
                        <tool.icon aria-hidden="true" className={cn('size-5', classes.text)} />
                        {t(tool.name)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <ul className="py-2">
            <li>
              <MenuLink href="/tools" onClick={close}>
                {t(`All ${tools.length} tools`)}
              </MenuLink>
            </li>
            {navPages.map((page) => (
              <li key={page.slug}>
                <MenuLink href={`/${page.slug}`} onClick={close}>
                  {t(page.label)}
                </MenuLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex-none border-t border-line p-5">
          <ChooseFileLink onClick={close} className={buttonVariants({ className: 'w-full' })} />
        </div>
      </dialog>
    </div>
  );
}

function MenuLink(props: { href: `/${string}`; onClick: () => void; children: ReactNode }) {
  return (
    <Link
      {...props}
      className="flex min-h-12 items-center px-5 font-semibold -outline-offset-3 hover:bg-sunken"
    />
  );
}
