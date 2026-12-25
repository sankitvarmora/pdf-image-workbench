import { ToolSeo } from '@/components/tool-page/tool-seo';
import { JpgToPdf } from '@/features/jpg-to-pdf/jpg-to-pdf-tool';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('jpg-to-pdf', 'hi');

export default function HindiJpgToPdfPage() {
  return (
    <>
      <JpgToPdf />
      <ToolSeo tool={getTool('jpg-to-pdf')} language="hi" />
    </>
  );
}
