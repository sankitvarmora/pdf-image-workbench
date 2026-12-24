import { useId } from 'react';
import { ToolLink } from '@/components/tool-link';
import type { Tool } from '@/lib/tools';

/** Tools to use next on a finished file. Goes under `DownloadState`. */
export function NextTools({
  tools,
  noun,
  onPick,
}: {
  tools: readonly Tool[];
  /** What was made, such as "PDF" or "picture". */
  noun: string;
  /** Hand the file over here. The page changes right after. */
  onPick: (tool: Tool) => void;
}) {
  const id = useId();
  if (tools.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-h4">
        Do more with this {noun}
      </h2>
      {tools.some((tool) => tool.status === 'live') && (
        <p className="mt-1 text-ink-muted">It opens in the next tool, so you don’t add it again.</p>
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {tools.map((tool) => (
          <li key={tool.slug}>
            <ToolLink
              tool={tool}
              disabled={tool.status !== 'live'}
              onNavigate={() => onPick(tool)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
