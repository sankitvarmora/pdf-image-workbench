import { ToolSeo } from '@/components/tool-page/tool-seo';
import { ProtectPdf } from '@/features/protect-pdf/protect-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('protect-pdf');

export default function ProtectPdfPage() {
  return (
    <>
      <ProtectPdf />
      <ToolSeo tool={getTool('protect-pdf')} />
    </>
  );
}
