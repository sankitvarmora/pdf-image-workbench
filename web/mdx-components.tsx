import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';

const linkClasses =
  'font-semibold text-primary underline underline-offset-4 hover:text-primary-hover';

/** How the text of a guide looks. See "Guides" in docs/DESIGN.md. */
const components: MDXComponents = {
  h2: (props) => <h2 {...props} className="mt-12 text-title md:text-h3" />,
  h3: (props) => <h3 {...props} className="mt-8 text-h4" />,
  p: (props) => <p {...props} className="mt-4 text-body-lg" />,
  ul: (props) => <ul {...props} className="mt-4 list-disc space-y-3 pl-6 text-body-lg" />,
  ol: (props) => <ol {...props} className="mt-4 list-decimal space-y-3 pl-6 text-body-lg" />,
  strong: (props) => <strong {...props} className="font-semibold" />,
  code: (props) => <code {...props} className="rounded-sm bg-sunken px-1.5 wrap-anywhere" />,
  a: ({ href = '', children }) =>
    href.startsWith('/') ? (
      <Link href={href as `/${string}`} className={linkClasses}>
        {children}
      </Link>
    ) : (
      <a href={href} className={linkClasses}>
        {children}
      </a>
    ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
