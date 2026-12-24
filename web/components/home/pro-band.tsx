import { Check } from 'lucide-react';
import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button-variants';
import { proOffer } from '@/lib/home-content';

export function ProBand() {
  return (
    <section aria-labelledby="pro" className="bg-marker text-on-marker">
      <div className="mx-auto grid max-w-page gap-8 px-5 py-14 md:px-8 lg:grid-cols-[1fr_23.75rem] lg:items-center lg:px-16 lg:py-22">
        <div>
          <h2 id="pro" className="text-h2 xl:text-h1">
            {proOffer.title}
          </h2>
          <ul className="mt-5 space-y-2.5 text-body-lg font-semibold">
            {proOffer.features.map((feature) => (
              <li key={feature} className="flex items-center gap-3.5">
                <Check aria-hidden="true" className="size-5 stroke-2" />
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="heading text-h2">{proOffer.price}</p>
          <p className="text-body-lg">{proOffer.terms}</p>
          <Link
            href="/pricing"
            className={buttonVariants({ size: 'lg', className: 'mt-5 w-full' })}
          >
            See what’s in Pro
          </Link>
        </div>
      </div>
    </section>
  );
}
