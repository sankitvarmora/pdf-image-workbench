import { ToolSeo } from '@/components/tool-page/tool-seo';
import { CropImage } from '@/features/crop-image/crop-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('crop-image');

export default function CropImagePage() {
  return (
    <>
      <CropImage />
      <ToolSeo tool={getTool('crop-image')} />
    </>
  );
}
