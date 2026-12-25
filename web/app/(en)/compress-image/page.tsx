import { ToolSeo } from '@/components/tool-page/tool-seo';
import { CompressImage } from '@/features/compress-image/compress-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('compress-image');

export default function CompressImagePage() {
  return (
    <>
      <CompressImage />
      <ToolSeo tool={getTool('compress-image')} />
    </>
  );
}
