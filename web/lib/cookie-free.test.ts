import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The site has no cookie banner, because it sets no cookies and saves nothing to recognize a
// visitor. If one of these tests fails, don't just change the list. Something new is saved on the
// person's device, or loaded from another company, and the banner has to be thought through again.

const root = new URL('../../', import.meta.url);

/** The code we ship, by path, without comments and tests. */
function code(folder: string, extension: RegExp): [path: string, text: string][] {
  return readdirSync(new URL(folder, root), { recursive: true, encoding: 'utf8' })
    .filter((name) => extension.test(name) && !/[._]test\./.test(name))
    .map((name) => {
      const text = readFileSync(new URL(folder + name, root), 'utf8');
      return [folder + name, text.replace(/^\s*(\/\/|\*|\/\*).*$/gm, '')];
    });
}
const web = ['app/', 'components/', 'content/', 'features/', 'lib/', 'src/'].flatMap((folder) =>
  code(`web/${folder}`, /\.(tsx?|mdx)$/),
);
const config = readFileSync(new URL('web/next.config.ts', root), 'utf8');
const api = [...code('api/internal/', /\.go$/), ...code('api/cmd/', /\.go$/)];

const filesWith = (files: typeof web, pattern: RegExp) =>
  files.filter(([, text]) => pattern.test(text)).map(([path]) => path);

describe('no cookie banner is needed', () => {
  it('looks at the whole site and API', () => {
    expect(web.length).toBeGreaterThan(80);
    expect(api.length).toBeGreaterThan(20);
  });

  it('sets and reads no cookies', () => {
    expect(filesWith(web, /document\.cookie|cookieStore|next\/headers|set-cookie/i)).toEqual([]);
    expect(config).not.toMatch(/cookie/i);
    expect(filesWith(api, /SetCookie|Set-Cookie|http\.Cookie|\.Cookies?\(/)).toEqual([]);
  });

  it('saves only what the person asked for: the theme, and large results', () => {
    expect(filesWith(web, /localStorage/)).toEqual(['web/lib/theme.ts']);
    expect(filesWith(web, /indexedDB/)).toEqual(['web/lib/disk-files.ts']);
    expect(filesWith(web, /sessionStorage|caches\.open|serviceWorker/)).toEqual([]);
  });

  it('loads no script of another company, except the bot check for uploads', () => {
    const loads = /createElement\('script'\)|next\/script|<script\s[^>]*src=|<iframe/;
    expect(filesWith(web, loads)).toEqual(['web/lib/bot-check.ts']);
  });

  it('counts use without reading anything about the visitor', () => {
    const analytics = web.find(([path]) => path === 'web/lib/analytics.ts')?.[1];
    expect(analytics).toBeDefined();
    expect(analytics).not.toMatch(
      /navigator|screen|location|document|window|storage|\.name|\.message|Intl/i,
    );
  });
});
