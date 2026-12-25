import { ToolSeo } from '@/components/tool-page/tool-seo';
import { RotateImage } from '@/features/rotate-image/rotate-image';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('rotate-image', 'hi');

export default function HindiRotateImagePage() {
  return (
    <>
      <RotateImage />
      <ToolSeo tool={getTool('rotate-image')} language="hi" />
    </>
  );
}
