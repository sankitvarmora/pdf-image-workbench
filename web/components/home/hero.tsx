import { ShieldCheck } from 'lucide-react';
import { HomeDropzone } from '@/components/home/home-dropzone';
import { ToolSearch } from '@/components/home/tool-search';

export function Hero() {
  return (
    <section className="bg-primary text-on-primary">
      {/* One column until 1280px, because the headline doesn't fit beside the drop zone. */}
      <div className="mx-auto grid max-w-page gap-7 px-5 pt-8 pb-10 md:gap-8 md:px-8 md:py-14 lg:px-16 xl:grid-cols-[5fr_6fr] xl:grid-rows-[1fr_auto_auto_1fr] xl:gap-x-14 xl:gap-y-0 xl:pb-16">
        <div className="xl:row-start-2">
          {/* text-h1, not text-display: the design's size, and 72px doesn't fit the column. */}
          <h1 className="text-h2 md:text-h1 md:leading-15.25">
            Fix PDFs and
            <br />
            images fast,
            <br />
            <span className="-mx-2 inline-block bg-marker px-2 leading-10 text-on-marker md:leading-14">
              with no signup
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-body-lg text-pretty md:mt-7">
            When a tool can run in your browser, your files stay with you. The ones that need our
            server tell you first.
          </p>
        </div>
        <div className="min-w-0 xl:col-start-2 xl:row-span-4 xl:row-start-1">
          <HomeDropzone />
        </div>
        <div className="min-w-0 xl:col-start-1 xl:row-start-3 xl:pt-8">
          <ToolSearch />
          <p className="mt-5 flex items-center gap-2.5 font-semibold">
            <ShieldCheck aria-hidden="true" className="size-6" />
            All tools free. No account. The same for everyone.
          </p>
        </div>
      </div>
    </section>
  );
}
