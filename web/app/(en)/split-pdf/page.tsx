import { ToolSeo } from '@/components/tool-page/tool-seo';
import { SplitPdf } from '@/features/split-pdf/split-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('split-pdf');

export default function SplitPdfPage() {
  return (
    <>
      <SplitPdf />
      <ToolSeo tool={getTool('split-pdf')} />
    </>
  );
}
