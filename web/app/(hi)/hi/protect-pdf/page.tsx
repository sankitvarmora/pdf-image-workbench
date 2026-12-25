import { ToolSeo } from '@/components/tool-page/tool-seo';
import { ProtectPdf } from '@/features/protect-pdf/protect-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('protect-pdf', 'hi');

export default function HindiProtectPdfPage() {
  return (
    <>
      <ProtectPdf />
      <ToolSeo tool={getTool('protect-pdf')} language="hi" />
    </>
  );
}
