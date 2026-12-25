import { ToolSeo } from '@/components/tool-page/tool-seo';
import { CompressPdf } from '@/features/compress-pdf/compress-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('compress-pdf', 'hi');

export default function HindiCompressPdfPage() {
  return (
    <>
      <CompressPdf />
      <ToolSeo tool={getTool('compress-pdf')} language="hi" />
    </>
  );
}
