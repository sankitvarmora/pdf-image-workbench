import { LegalPage, legalMetadata } from '@/components/legal-page';
import Text from '@/content/legal/terms.mdx';

export const metadata = legalMetadata('terms');

export default function TermsPage() {
  return <LegalPage slug="terms" Text={Text} />;
}
