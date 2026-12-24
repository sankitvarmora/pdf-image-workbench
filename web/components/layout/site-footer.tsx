import { ChevronDown, Globe } from 'lucide-react';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { copyrightYear, footerPages, siteName } from '@/lib/site';
import { categories, categoryHref, toolHref, tools, toolsInCategory } from '@/lib/tools';
import { cn } from '@/lib/utils';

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

export function SiteFooter() {
  return (
    <footer className="bg-footer text-on-footer dark:border-t dark:border-footer-line">
      <div className="mx-auto max-w-page px-5 pt-12 pb-8 md:px-8 lg:px-16 lg:pt-16">
        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-x-5 gap-y-10 lg:grid-cols-[1.7fr_repeat(5,1fr)]"
        >
          <div className="max-lg:col-span-2">
            <Logo onFooter />
            {/* True only while every tool runs in the browser. See DESIGN.md section 12. */}
            <p className="heading mt-6 text-title">
              Your files stay on
              <br />
              <span className="bg-marker px-1.5 whitespace-nowrap text-on-marker">
                your device.
              </span>
            </p>
          </div>
          <FooterColumn title="Tools" links={phoneToolLinks} className="lg:hidden" />
          {categories.map((category) => (
            <FooterColumn
              key={category.id}
              title={category.name}
              links={toolsInCategory(category.id).map((tool) => ({
                label: tool.name,
                href: toolHref(tool),
              }))}
              className="max-lg:hidden"
            />
          ))}
          <FooterColumn
            title={siteName}
            links={footerPages.map((page) => ({ label: page.label, href: `/${page.slug}` }))}
          />
        </nav>
        <div className="mt-12 flex items-center justify-between gap-5 border-t border-footer-line pt-5">
          <p className="text-label text-footer-muted">
            © {copyrightYear} {siteName}
          </p>
          <LanguagePicker />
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
      <ul className="mt-2">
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

/** English only for now. Add Hindi here when its translations exist. */
function LanguagePicker() {
  const icon = 'pointer-events-none absolute top-1/2 size-5 -translate-y-1/2';
  return (
    <div className="relative">
      <Globe aria-hidden="true" className={cn(icon, 'left-4')} />
      <select
        aria-label="Language"
        className="h-11 cursor-pointer appearance-none rounded-sm border border-footer-muted bg-footer pr-11 pl-11 font-semibold outline-on-footer hover:border-on-footer"
      >
        <option>English</option>
      </select>
      <ChevronDown aria-hidden="true" className={cn(icon, 'right-4')} />
    </div>
  );
}
