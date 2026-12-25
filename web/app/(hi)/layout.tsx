import '@fontsource/ibm-plex-sans-devanagari/devanagari-400.css';
import '@fontsource/ibm-plex-sans-devanagari/devanagari-600.css';
import '@fontsource/ibm-plex-sans-devanagari/devanagari-700.css';
import type { ReactNode } from 'react';
import { SiteDocument } from '@/components/layout/site-document';
import { HindiProvider } from '@/lib/i18n/hindi-provider';
import { siteMetadata } from '@/lib/seo';

export const metadata = siteMetadata;

export default function HindiLayout({ children }: { children: ReactNode }) {
  return (
    <SiteDocument language="hi" Provider={HindiProvider}>
      {children}
    </SiteDocument>
  );
}
