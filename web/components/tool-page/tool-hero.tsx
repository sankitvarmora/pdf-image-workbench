'use client';

import { ChevronRight, CloudUpload, MonitorCheck } from 'lucide-react';
import Link from 'next/link';
import { LanguageLink } from '@/components/language-link';
import { categoryClasses } from '@/lib/category-classes';
import { useLanguage } from '@/lib/i18n/use-language';
import { categories, categoryHref, toolIntro, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

export function ToolHero({ tool, serverNotice }: { tool: Tool; serverNotice?: string }) {
  const { language, t } = useLanguage();
  const category = categories.find((item) => item.id === tool.category);
  return (
    <div className={cn('text-on-category', categoryClasses[tool.category].fill)}>
      <div className="mx-auto max-w-page px-5 py-3 md:px-8 md:pt-8 md:pb-10 lg:px-16">
        {category && (
          <div className="mb-6 flex items-center justify-between gap-6 max-md:hidden">
            <nav aria-label={t('Breadcrumb')}>
              <ol className="flex items-center gap-2">
                <li>
                  <Link
                    href={categoryHref(category.id)}
                    className="-my-2.5 flex min-h-touch items-center font-semibold underline underline-offset-4 outline-on-category"
                  >
                    {t(category.linkLabel)}
                  </Link>
                </li>
                <li aria-current="page" className="flex items-center gap-2">
                  <ChevronRight aria-hidden="true" className="size-4" />
                  {t(tool.name)}
                </li>
              </ol>
            </nav>
            {tool.status === 'live' && (
              <LanguageLink
                tool={tool}
                language={language}
                className="-my-2.5 outline-on-category"
              />
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <div className="flex min-w-0 items-center gap-3.5 md:gap-7">
            <tool.icon aria-hidden="true" className="size-6 md:size-15" />
            <div className="min-w-0">
              <h1 className="text-title md:text-h1">{t(tool.name)}</h1>
              <p className="mt-1 text-body-lg max-md:hidden">{t(toolIntro(tool))}</p>
            </div>
          </div>
          {serverNotice ? (
            <p className="flex max-w-md items-start gap-3 font-semibold">
              <CloudUpload aria-hidden="true" className="size-6" />
              {t(serverNotice)}
            </p>
          ) : (
            <p className="flex items-center gap-3 font-semibold max-md:hidden">
              <MonitorCheck aria-hidden="true" className="size-6.5" />
              {t('Your files stay on your device')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
