import { ToolSeo } from '@/components/tool-page/tool-seo';
import { SignPdf } from '@/features/sign-pdf/sign-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('sign-pdf', 'hi');

export default function HindiSignPdfPage() {
  return (
    <>
      <SignPdf />
      <ToolSeo tool={getTool('sign-pdf')} language="hi" />
    </>
  );
}
