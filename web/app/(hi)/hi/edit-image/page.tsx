import { ToolSeo } from '@/components/tool-page/tool-seo';
import { EditImage } from '@/features/edit-image/edit-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('edit-image', 'hi');

export default function HindiEditImagePage() {
  return (
    <>
      <EditImage />
      <ToolSeo tool={getTool('edit-image')} language="hi" />
    </>
  );
}
