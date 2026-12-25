import { ToolSeo } from '@/components/tool-page/tool-seo';
import { SplitPdf } from '@/features/split-pdf/split-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('split-pdf', 'hi');

export default function HindiSplitPdfPage() {
  return (
    <>
      <SplitPdf />
      <ToolSeo tool={getTool('split-pdf')} language="hi" />
    </>
  );
}
