import { ToolSeo } from '@/components/tool-page/tool-seo';
import { MergePdf } from '@/features/merge-pdf/merge-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('merge-pdf');

export default function MergePdfPage() {
  return (
    <>
      <MergePdf />
      <ToolSeo tool={getTool('merge-pdf')} />
    </>
  );
}
