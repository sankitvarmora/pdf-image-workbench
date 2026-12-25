import { ToolSeo } from '@/components/tool-page/tool-seo';
import { PdfToWord } from '@/features/pdf-to-word/pdf-to-word';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('pdf-to-word', 'hi');

export default function HindiPdfToWordPage() {
  return (
    <>
      <PdfToWord />
      <ToolSeo tool={getTool('pdf-to-word')} language="hi" />
    </>
  );
}
