'use client';

import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/lib/i18n/use-language';
import { toggleTheme } from '@/lib/theme';

export function ThemeToggle() {
  const { t } = useLanguage();
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t('Switch between light and dark theme')}
      onClick={toggleTheme}
    >
      {/* CSS picks the icon, so the server and browser render the same markup. */}
      <Moon aria-hidden="true" className="dark:hidden" />
      <Sun aria-hidden="true" className="hidden dark:block" />
    </Button>
  );
}
