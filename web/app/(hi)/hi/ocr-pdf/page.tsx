import { ToolSeo } from '@/components/tool-page/tool-seo';
import { OcrPdf } from '@/features/ocr-pdf/ocr-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('ocr-pdf', 'hi');

export default function HindiOcrPdfPage() {
  return (
    <>
      <OcrPdf />
      <ToolSeo tool={getTool('ocr-pdf')} language="hi" />
    </>
  );
}
