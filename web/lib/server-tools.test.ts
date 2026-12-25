import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { serverTools } from './tools';

it('knows the same server tools as the API', () => {
  const goFiles = ['office', 'html'].map((name) =>
    readFileSync(new URL(`../../api/internal/tools/${name}.go`, import.meta.url), 'utf8'),
  );
  for (const { slug } of serverTools) expect(goFiles.join()).toContain(`"${slug}"`);
});
