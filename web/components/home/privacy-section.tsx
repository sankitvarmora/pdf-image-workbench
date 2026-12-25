import {
  ArrowRight,
  CloudUpload,
  FileCheck,
  FileText,
  MonitorCheck,
  Trash2,
  UserRoundX,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Fragment } from 'react';
import { Section } from '@/components/home/section';
import { serverTools, type Tool } from '@/lib/tools';
import { cn } from '@/lib/utils';

const journey = [
  { label: 'Your file', icon: FileText, tile: 'bg-pdf text-on-category' },
  { label: 'The tool', icon: Wrench, tile: 'bg-primary text-on-primary' },
  { label: 'Your new file', icon: FileCheck, tile: 'bg-marker text-on-marker' },
];

const promises = [
  {
    icon: MonitorCheck,
    title: 'Your browser comes first',
    text: 'Tools such as Merge PDF work on your own computer or phone. Those files never travel to us.',
  },
  {
    icon: Trash2,
    title: 'Deleted automatically',
    text: 'Close the tab and your files are cleared from the page. Files on our server are deleted after 1 hour.',
  },
  {
    icon: UserRoundX,
    title: 'No sign-up',
    text: 'Open a tool and start. You don’t need an account or an email address.',
  },
];

/** Must stay true for every live tool. See DESIGN.md section 12. */
export function PrivacySection() {
  return (
    <Section id="privacy" title="You always know where your files go" className="bg-sunken">
      <div className="mt-8 grid gap-4 md:grid-cols-[1fr_13rem] md:gap-6 lg:mt-12 lg:grid-cols-[1fr_23.875rem]">
        <div className="flex flex-col rounded-md border-2 border-ink bg-surface p-5 md:p-8">
          <h3 className="text-h4">Your device</h3>
          <div className="mt-4 flex flex-col gap-3 md:mt-7 md:flex-1 md:flex-row md:items-center md:justify-evenly">
            {journey.map((step, index) => (
              <Fragment key={step.label}>
                {index > 0 && (
                  <ArrowRight
                    aria-hidden="true"
                    className="ml-3.5 size-6 text-primary max-md:rotate-90 md:mb-9 md:ml-0"
                  />
                )}
                <Step {...step} />
              </Fragment>
            ))}
          </div>
        </div>
        <div className="rounded-md border-2 border-dashed border-control p-5 md:p-8">
          <h3 className="text-h4">Our servers</h3>
          <div className="mt-4 flex flex-col md:mt-7 md:items-center">
            <Step label="Only when a tool says so" icon={CloudUpload} tile="bg-line text-ink" />
          </div>
          <p className="mt-5 text-small text-ink-muted">
            {listNames(serverTools)} need our server. They say so before you choose a file, and we
            delete your file after 1 hour.
          </p>
        </div>
      </div>

      <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-6 lg:mt-12 lg:gap-8">
        {promises.map((promise) => (
          <li key={promise.title} className="border-t-2 border-ink pt-5">
            <promise.icon aria-hidden="true" className="size-8 text-primary" />
            <h3 className="mt-3 text-h4">{promise.title}</h3>
            <p className="mt-3 text-ink-muted">{promise.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function listNames(list: readonly Tool[]) {
  return new Intl.ListFormat('en-GB').format(list.map((tool) => tool.name));
}

function Step({ label, icon: Icon, tile }: { label: string; icon: LucideIcon; tile: string }) {
  return (
    <p className="flex items-center gap-3.5 font-semibold md:min-w-24 md:flex-col md:gap-3">
      <span
        className={cn(
          'flex size-13 flex-none items-center justify-center rounded-sm md:size-18 [&_svg]:size-6.5 md:[&_svg]:size-9',
          tile,
        )}
      >
        <Icon aria-hidden="true" />
      </span>
      {label}
    </p>
  );
}
