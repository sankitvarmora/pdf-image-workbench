import { ToolSeo } from '@/components/tool-page/tool-seo';
import { OfficeToPdf } from '@/features/office-to-pdf/office-to-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('excel-to-pdf', 'hi');

export default function HindiExcelToPdfPage() {
  return (
    <>
      <OfficeToPdf slug="excel-to-pdf" />
      <ToolSeo tool={getTool('excel-to-pdf')} language="hi" />
    </>
  );
}
