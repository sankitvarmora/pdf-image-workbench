import { ToolSeo } from '@/components/tool-page/tool-seo';
import { HtmlToPdf } from '@/features/html-to-pdf/html-to-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('html-to-pdf', 'hi');

export default function HindiHtmlToPdfPage() {
  return (
    <>
      <HtmlToPdf />
      <ToolSeo tool={getTool('html-to-pdf')} language="hi" />
    </>
  );
}
