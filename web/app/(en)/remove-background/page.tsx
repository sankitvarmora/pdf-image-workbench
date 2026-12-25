import { ToolSeo } from '@/components/tool-page/tool-seo';
import { RemoveBackground } from '@/features/remove-background/remove-background';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('remove-background');

export default function RemoveBackgroundPage() {
  return (
    <>
      <RemoveBackground />
      <ToolSeo tool={getTool('remove-background')} />
    </>
  );
}
