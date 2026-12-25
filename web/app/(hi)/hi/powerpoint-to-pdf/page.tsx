import { ToolSeo } from '@/components/tool-page/tool-seo';
import { OfficeToPdf } from '@/features/office-to-pdf/office-to-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('powerpoint-to-pdf', 'hi');

export default function HindiPowerPointToPdfPage() {
  return (
    <>
      <OfficeToPdf slug="powerpoint-to-pdf" />
      <ToolSeo tool={getTool('powerpoint-to-pdf')} language="hi" />
    </>
  );
}
