import Link from 'next/link';
import { ChooseFileLink } from '@/components/layout/choose-file-link';
import { MobileMenu } from '@/components/layout/mobile-menu';
import { ToolsMenu } from '@/components/layout/tools-menu';
import { Logo } from '@/components/logo';
import { ThemeToggle } from '@/components/theme-toggle';
import { buttonVariants } from '@/components/ui/button-variants';
import type { Language } from '@/lib/i18n/translate';
import { translatorFor } from '@/lib/i18n/translator';
import { navPages } from '@/lib/site';

export function SiteHeader({ language }: { language: Language }) {
  const t = translatorFor(language);
  return (
    <header className="relative z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-17 max-w-page items-center px-5 md:px-8 lg:h-19 lg:px-16">
        <Link href="/" aria-label={t('Papertuck home')} className="flex min-h-touch items-center">
          <Logo />
        </Link>
        <nav aria-label={t('Main')} className="ml-4 hidden items-center lg:flex">
          <ToolsMenu />
          {navPages.map((page) => (
            <Link
              key={page.slug}
              href={`/${page.slug}`}
              className="flex h-12 items-center px-5 font-semibold transition-colors duration-120 hover:bg-sunken"
            >
              {t(page.label)}
            </Link>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-5 lg:flex">
          <ThemeToggle />
          {/* Hidden on tool pages, which have their own drop zone. Next.js keeps a page you left
              in the document with `display: none`, so that one must not count. */}
          <ChooseFileLink
            className={buttonVariants({
              variant: 'secondary',
              size: 'sm',
              className: 'group-has-[[data-tool-page]:not([style*=none])]/body:hidden',
            })}
          />
        </div>
        <div className="ml-auto lg:hidden">
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
