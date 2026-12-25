import { ToolSeo } from '@/components/tool-page/tool-seo';
import { EditPdf } from '@/features/edit-pdf/edit-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('edit-pdf');

export default function EditPdfPage() {
  return (
    <>
      <EditPdf />
      <ToolSeo tool={getTool('edit-pdf')} />
    </>
  );
}
