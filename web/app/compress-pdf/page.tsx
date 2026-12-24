import { ToolSeo } from '@/components/tool-page/tool-seo';
import { CompressPdf } from '@/features/compress-pdf/compress-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('compress-pdf');

export default function CompressPdfPage() {
  return (
    <>
      <CompressPdf />
      <ToolSeo tool={getTool('compress-pdf')} />
    </>
  );
}
