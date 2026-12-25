import { ToolSeo } from '@/components/tool-page/tool-seo';
import { HeicToJpg } from '@/features/heic-to-jpg/heic-to-jpg';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('heic-to-jpg');

export default function HeicToJpgPage() {
  return (
    <>
      <HeicToJpg />
      <ToolSeo tool={getTool('heic-to-jpg')} />
    </>
  );
}
