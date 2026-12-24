import { Download, FileText } from 'lucide-react';
import type { ReactNode } from 'react';
import { CategoryTile } from '@/components/category-tile';
import { Section } from '@/components/home/section';
import { getTool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const steps: readonly { title: string; text: string; picture: ReactNode }[] = [
  {
    title: 'Drop your file',
    text: 'Drag it in, or choose it from your computer or phone.',
    picture: (
      <div className="flex h-full items-center justify-center gap-3 border-2 border-dashed border-primary bg-primary-tint font-semibold">
        <FileText className="size-7 text-pdf" />
        lease.pdf
      </div>
    ),
  },
  {
    title: 'Pick a tool',
    text: 'We suggest the ones that suit your file. You can change any setting.',
    picture: (
      <div className="flex h-full flex-col justify-center gap-2">
        <ToolRow slug="compress-pdf" className="border-pdf bg-pdf-tint" />
        <ToolRow slug="split-pdf" className="border-line bg-surface" />
      </div>
    ),
  },
  {
    title: 'Download it',
    text: 'Save the new file. Your original stays as it was.',
    picture: (
      <div className="flex h-full flex-col justify-center gap-2.5">
        <div className="heading bg-marker px-3.5 py-2.5 text-h4 text-on-marker">75% smaller</div>
        <div className="flex h-11 items-center justify-center gap-2.5 rounded-sm bg-primary font-semibold text-on-primary">
          <Download className="size-5" />
          Download PDF
        </div>
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" title="How it works" className="bg-surface">
      <ol className="mt-8 grid gap-12 md:grid-cols-3 md:gap-6 lg:mt-10 lg:gap-8">
        {steps.map((step, index) => (
          <li key={step.title}>
            {/* Pictures of the interface, not controls. */}
            <div
              aria-hidden="true"
              className="h-37 rounded-md border border-line bg-page p-5 md:max-lg:p-4"
            >
              {step.picture}
            </div>
            <div className="mt-4 flex gap-3.5">
              <span aria-hidden="true" className="heading text-h2 text-primary">
                {index + 1}
              </span>
              <div className="pt-1.5">
                <h3 className="text-title">{step.title}</h3>
                <p className="mt-1 text-pretty text-ink-muted">{step.text}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function ToolRow({ slug, className }: { slug: string; className: string }) {
  const tool = getTool(slug);
  return (
    <div
      className={cn(
        'flex h-12.5 items-center gap-3 rounded-sm border px-2 font-semibold',
        className,
      )}
    >
      <CategoryTile
        category={tool.category}
        icon={tool.icon}
        className="size-8.5 [&_svg]:size-4.5"
      />
      {tool.name}
    </div>
  );
}
