import { ToolSeo } from '@/components/tool-page/tool-seo';
import { UpscaleImage } from '@/features/upscale-image/upscale-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('upscale-image', 'hi');

export default function HindiUpscaleImagePage() {
  return (
    <>
      <UpscaleImage />
      <ToolSeo tool={getTool('upscale-image')} language="hi" />
    </>
  );
}
