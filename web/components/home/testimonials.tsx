import { Section } from '@/components/home/section';
import { testimonials } from '@/lib/home-content';

export function Testimonials() {
  return (
    <Section id="testimonials" title="What people say">
      {/* Scrolls sideways below 1024px, out to the screen edges. Focusable for arrow keys. */}
      <div
        role="region"
        aria-labelledby="testimonials"
        tabIndex={0}
        className="-mx-5 mt-6 overflow-x-auto px-5 -outline-offset-3 max-lg:snap-x max-lg:scroll-px-5 md:-mx-8 md:px-8 md:max-lg:scroll-px-8 lg:mx-0 lg:mt-8 lg:overflow-visible lg:px-0"
      >
        <ul className="flex w-max gap-3 lg:grid lg:w-auto lg:grid-cols-3 lg:gap-5">
          {testimonials.map((item) => (
            <li key={item.quote} className="w-74 max-w-[80vw] snap-start lg:w-auto lg:max-w-none">
              <figure className="flex h-full flex-col justify-between gap-8 rounded-md border border-line bg-surface p-6">
                <blockquote className="text-body-lg">{item.quote}</blockquote>
                <figcaption className="flex items-center gap-3.5">
                  <span
                    aria-hidden="true"
                    className="flex size-14 flex-none items-center justify-center bg-sunken text-small text-ink-muted"
                  >
                    Photo
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-ink-muted">{item.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
