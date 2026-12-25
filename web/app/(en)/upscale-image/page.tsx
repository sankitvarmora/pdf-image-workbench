import { ToolSeo } from '@/components/tool-page/tool-seo';
import { UpscaleImage } from '@/features/upscale-image/upscale-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('upscale-image');

export default function UpscaleImagePage() {
  return (
    <>
      <UpscaleImage />
      <ToolSeo tool={getTool('upscale-image')} />
    </>
  );
}
