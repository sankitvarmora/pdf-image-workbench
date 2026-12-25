import { ToolSeo } from '@/components/tool-page/tool-seo';
import { OfficeToPdf } from '@/features/office-to-pdf/office-to-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('word-to-pdf');

export default function WordToPdfPage() {
  return (
    <>
      <OfficeToPdf slug="word-to-pdf" />
      <ToolSeo tool={getTool('word-to-pdf')} />
    </>
  );
}
