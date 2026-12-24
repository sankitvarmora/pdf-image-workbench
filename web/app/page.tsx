import type { Metadata } from 'next';
import { Faq } from '@/components/faq';
import { Hero } from '@/components/home/hero';
import { HowItWorks } from '@/components/home/how-it-works';
import { PopularTools } from '@/components/home/popular-tools';
import { PrivacySection } from '@/components/home/privacy-section';
import { ProBand } from '@/components/home/pro-band';
import { Testimonials } from '@/components/home/testimonials';
import { ToolsBrowser } from '@/components/tools-browser';
import { homeFaq } from '@/lib/home-content';
import { siteName } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: `${siteName}: PDF and image tools with no uploads` },
  description:
    'Merge, compress, convert and edit PDFs and images in your browser. No uploads and no account.',
};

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
      <ProBand />
      <Faq title="Questions, answered" items={homeFaq} large />
    </>
  );
}
