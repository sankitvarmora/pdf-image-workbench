import { LegalPage, legalMetadata } from '@/components/legal-page';
import Text from '@/content/legal/privacy.mdx';

export const metadata = legalMetadata('privacy');

export default function PrivacyPage() {
  return <LegalPage slug="privacy" Text={Text} />;
}
