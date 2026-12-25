import { ToolSeo } from '@/components/tool-page/tool-seo';
import { AddWatermark } from '@/features/add-watermark/add-watermark';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('add-watermark', 'hi');

export default function HindiAddWatermarkPage() {
  return (
    <>
      <AddWatermark />
      <ToolSeo tool={getTool('add-watermark')} language="hi" />
    </>
  );
}
