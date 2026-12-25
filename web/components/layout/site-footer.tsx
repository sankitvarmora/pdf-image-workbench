import Link from 'next/link';
import { Suspense } from 'react';
import { LanguagePicker } from '@/components/layout/language-picker';
import { Logo } from '@/components/logo';
import type { Language } from '@/lib/i18n/translate';
import { translatorFor } from '@/lib/i18n/translator';
import { copyrightYear, footerPages, siteName } from '@/lib/site';
import { categories, categoryHref, toolHref, tools, toolsInCategory } from '@/lib/tools';

interface FooterLink {
  label: string;
  href: `/${string}`;
}

const phoneToolLinks: readonly FooterLink[] = [
  { label: `All ${tools.length} tools`, href: '/tools' },
  ...categories.map((category) => ({
    label: category.linkLabel,
    href: categoryHref(category.id),
  })),
];

export function SiteFooter({ language }: { language: Language }) {
  const t = translatorFor(language);
  const translated = (links: readonly FooterLink[]) =>
    links.map((link) => ({ ...link, label: t(link.label) }));
  return (
    <footer className="bg-footer text-on-footer dark:border-t dark:border-footer-line">
      <div className="mx-auto max-w-page px-5 pt-12 pb-8 md:px-8 lg:px-16 lg:pt-16">
        <nav
          aria-label={t('Footer')}
          className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-[1.8fr_repeat(5,1fr)] lg:gap-x-6"
        >
          <div className="max-lg:col-span-2">
            <Logo onFooter />
            {/* Must be true for every live tool. See DESIGN.md section 12. */}
            <p className="heading mt-6 text-title">
              {t('Always know where')}
              <br />
              <span className="bg-marker px-1.5 whitespace-nowrap text-on-marker">
                {t('your files go.')}
              </span>
            </p>
          </div>
          <FooterColumn
            title={t('Tools')}
            links={translated(phoneToolLinks)}
            className="lg:hidden"
          />
          {categories.map((category) => (
            <FooterColumn
              key={category.id}
              title={t(category.name)}
              links={toolsInCategory(category.id).map((tool) => ({
                label: t(tool.name),
                href: toolHref(tool, language),
              }))}
              className="max-lg:hidden"
            />
          ))}
          <FooterColumn
            title={siteName}
            links={translated(
              footerPages.map((page) => ({ label: page.label, href: `/${page.slug}` })),
            )}
          />
        </nav>
        <div className="mt-12 flex items-center justify-between gap-5 border-t border-footer-line pt-5">
          <p className="text-label text-footer-muted">
            © {copyrightYear} {siteName}
          </p>
          {/* It reads the address, which isn't known for every page at build time. */}
          <Suspense>
            <LanguagePicker />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
  className,
}: {
  title: string;
  links: readonly FooterLink[];
  className?: string;
}) {
  return (
    <div className={className}>
      <h2 className="text-body">{title}</h2>
      <ul className="mt-1.5">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex min-h-touch items-center text-footer-muted outline-on-footer transition-colors duration-120 hover:text-on-footer"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
