import { ToolSeo } from '@/components/tool-page/tool-seo';
import { PdfToJpg } from '@/features/pdf-to-jpg/pdf-to-jpg';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('pdf-to-jpg');

export default function PdfToJpgPage() {
  return (
    <>
      <PdfToJpg />
      <ToolSeo tool={getTool('pdf-to-jpg')} />
    </>
  );
}
