import { Faq } from '@/components/faq';
import { Hero } from '@/components/home/hero';
import { HowItWorks } from '@/components/home/how-it-works';
import { PopularTools } from '@/components/home/popular-tools';
import { PrivacySection } from '@/components/home/privacy-section';
import { Testimonials } from '@/components/home/testimonials';
import { JsonLd } from '@/components/json-ld';
import { ToolsBrowser } from '@/components/tools-browser';
import { homeFaq } from '@/lib/home-content';
import { pageMetadata, siteUrl } from '@/lib/seo';
import { siteName } from '@/lib/site';

const title = `${siteName}: free PDF tools, no signup`;
const description =
  'Merge and compress PDFs, turn them into Word and back, and make scans searchable in Hindi and English. Free, with no signup.';

export const metadata = pageMetadata({
  title,
  absoluteTitle: true,
  description,
  path: '/',
  image: 'home',
});

export default function Home() {
  return (
    <>
      <Hero />
      <div className="mx-auto max-w-page px-5 pt-10 pb-16 md:px-8 lg:px-16 lg:pt-12 lg:pb-24">
        <PopularTools />
        <section aria-labelledby="all-tools" className="mt-16 lg:mt-22">
          <h2 id="all-tools" className="mb-6 text-h3 md:mb-8 md:text-h2">
            Every tool in one place
          </h2>
          <ToolsBrowser phoneCategory="pdf" />
        </section>
      </div>
      <PrivacySection />
      <HowItWorks />
      <Testimonials />
      <Faq title="Questions, answered" items={homeFaq} large />
      <JsonLd data={{ '@type': 'WebSite', name: siteName, url: siteUrl, description }} />
    </>
  );
}
