import { LegalPage, legalMetadata } from '@/components/legal-page';
import Text from '@/content/legal/about.mdx';

export const metadata = legalMetadata('about');

export default function AboutPage() {
  return <LegalPage slug="about" Text={Text} />;
}
