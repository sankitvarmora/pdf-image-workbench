'use client';

import { ChevronDown, Globe } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/lib/i18n/use-language';
import { liveTools, toolHref } from '@/lib/tools';
import { cn } from '@/lib/utils';

/** Offers Hindi only on pages that have a Hindi version. */
export function LanguagePicker() {
  const { language, t } = useLanguage();
  const pathname = usePathname();
  const tool = liveTools.find((item) => toolHref(item, language) === pathname);
  const icon = 'pointer-events-none absolute top-1/2 size-5 -translate-y-1/2';
  return (
    <div className="relative">
      <Globe aria-hidden="true" className={cn(icon, 'left-4')} />
      <select
        aria-label={t('Language')}
        // The address decides the language, also after a press on Back.
        autoComplete="off"
        value={language}
        onChange={(event) => {
          if (tool) location.assign(toolHref(tool, event.target.value === 'hi' ? 'hi' : 'en'));
        }}
        className="h-11 cursor-pointer appearance-none rounded-sm border border-footer-muted bg-footer pr-11 pl-11 font-semibold outline-on-footer hover:border-on-footer"
      >
        {(tool || language === 'en') && (
          <option value="en" lang="en">
            English
          </option>
        )}
        {(tool || language === 'hi') && (
          <option value="hi" lang="hi">
            हिन्दी
          </option>
        )}
      </select>
      <ChevronDown aria-hidden="true" className={cn(icon, 'right-4')} />
    </div>
  );
}
