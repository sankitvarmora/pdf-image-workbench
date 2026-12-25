import { ToolSeo } from '@/components/tool-page/tool-seo';
import { OrganizePdf } from '@/features/organize-pdf/organize-pdf';
import { toolMetadata } from '@/lib/tool-content';
import { getTool } from '@/lib/tools';

export const metadata = toolMetadata('organize-pdf', 'hi');

export default function HindiOrganizePdfPage() {
  return (
    <>
      <OrganizePdf />
      <ToolSeo tool={getTool('organize-pdf')} language="hi" />
    </>
  );
}
