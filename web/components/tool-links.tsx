'use client';

import { ToolLink } from '@/components/tool-link';
import { getTool } from '@/lib/tools';

/** Links to tools, for a Server Component. It can pass slugs, but not tools: icons are functions. */
export function ToolLinks({ slugs }: { slugs: readonly string[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {slugs.map((slug) => (
        <li key={slug}>
          <ToolLink tool={getTool(slug)} />
        </li>
      ))}
    </ul>
  );
}
