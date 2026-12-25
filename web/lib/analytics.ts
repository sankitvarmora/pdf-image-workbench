import type { Tool } from './tools';

// Counts how the tools are used, with our own Umami. It never knows who used them:
//
// - No cookies, and nothing is saved on or read from the device. So no cookie banner is needed.
//   lib/cookie-free.test.ts fails if that changes.
// - The functions below take a tool and numbers, never a text. File names and error messages have
//   no way in, and sizes and times leave the page only as ranges.
// - Every event has the same made-up address and browser. Umami would make a visitor ID from the
//   real ones, and look up the country. See analytics/README.md.

const umamiUrl = process.env.NEXT_PUBLIC_UMAMI_URL?.replace(/\/+$/, '');
const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
/** Both are set when you build the site. Without them, nothing is sent. */
export const countsUse = Boolean(umamiUrl && websiteId);

/** In place of what the request says about the visitor. Umami drops shorter names as bots. */
const nobody = { ip: '0.0.0.0', userAgent: 'Papertuck/1.0 (anonymous event)' };

const MB = 1024 * 1024;
const sizeRanges = [
  [100 * 1024, 'Under 100 KB'],
  [MB, '100 KB to 1 MB'],
  [5 * MB, '1 to 5 MB'],
  [20 * MB, '5 to 20 MB'],
  [100 * MB, '20 to 100 MB'],
  [Infinity, 'Over 100 MB'],
] as const;

const timeRanges = [
  [1000, 'Under 1 s'],
  [3000, '1 to 3 s'],
  [10_000, '3 to 10 s'],
  [30_000, '10 to 30 s'],
  [120_000, '30 s to 2 min'],
  [600_000, '2 to 10 min'],
  [Infinity, 'Over 10 min'],
] as const;

type SizeRange = (typeof sizeRanges)[number][1];
type TimeRange = (typeof timeRanges)[number][1];

/** Everything that can be sent. Add only what can't point to a person or a file. */
interface Events {
  'Tool started': { tool: string; size: SizeRange };
  'Tool finished': { tool: string; size: SizeRange; time: TimeRange };
  'Tool failed': {
    tool: string;
    size: SizeRange;
    time: TimeRange;
    /** If the person got an explanation, or only "Something went wrong". Never the message. */
    cause: 'Explained' | 'Unexpected';
  };
  'Tool canceled': { tool: string; size: SizeRange; time: TimeRange };
  'Opened next tool': { from: string; to: string; tools: string };
}

/** Counts one run of a tool, from the press on its button. */
export function countRun(tool: Tool, files: readonly Pick<File, 'size'>[]) {
  const start = performance.now();
  const size = rangeOf(
    sizeRanges,
    files.reduce((total, file) => total + file.size, 0),
  );
  const soFar = () => ({
    tool: tool.slug,
    size,
    time: rangeOf(timeRanges, performance.now() - start),
  });

  send('Tool started', { tool: tool.slug, size });
  return {
    finished: () => send('Tool finished', soFar()),
    failed: (explained: boolean) =>
      send('Tool failed', { ...soFar(), cause: explained ? 'Explained' : 'Unexpected' }),
    canceled: () => send('Tool canceled', soFar()),
  };
}

/** Counts a finished file that goes on to another tool. */
export function countNextTool(from: Tool, to: Tool) {
  // The pair too, because Umami counts each value by itself.
  send('Opened next tool', { from: from.slug, to: to.slug, tools: `${from.slug} > ${to.slug}` });
}

/** The first range that ends above the value. */
function rangeOf<Label extends string>(
  ranges: readonly (readonly [end: number, label: Label])[],
  value: number,
): Label {
  return (ranges.find(([end]) => value < end) ?? ranges[ranges.length - 1])[1];
}

function send<Name extends keyof Events>(name: Name, data: Events[Name]) {
  if (!countsUse) return;
  fetch(`${umamiUrl}/api/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'event', payload: { website: websiteId, name, data, ...nobody } }),
    // No cookies of the other address, and not the page that the person is on.
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    // Goes out even if the person leaves the page right after.
    keepalive: true,
    // An ad blocker or a broken connection must never get in the way of a tool.
  }).catch(() => {});
}
