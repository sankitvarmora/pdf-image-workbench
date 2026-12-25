import { ToolSeo } from '@/components/tool-page/tool-seo';
import { ExtractText } from '@/features/extract-text/extract-text';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('extract-text');

export default function ExtractTextPage() {
  return (
    <>
      <ExtractText />
      <ToolSeo tool={getTool('extract-text')} />
    </>
  );
}
