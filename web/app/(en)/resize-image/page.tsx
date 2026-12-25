import { ToolSeo } from '@/components/tool-page/tool-seo';
import { ResizeImage } from '@/features/resize-image/resize-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('resize-image');

export default function ResizeImagePage() {
  return (
    <>
      <ResizeImage />
      <ToolSeo tool={getTool('resize-image')} />
    </>
  );
}
