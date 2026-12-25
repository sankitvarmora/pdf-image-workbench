import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { liveTools } from './tools';

it('has browser tests for every live tool', () => {
  const folder = new URL('../e2e/', import.meta.url);
  const tests = readdirSync(folder)
    .filter((name) => name.endsWith('.spec.ts'))
    .map((name) => readFileSync(new URL(name, folder), 'utf8'))
    .join();
  for (const { slug } of liveTools) expect(tests).toMatch(new RegExp(`slug(:| =) '${slug}'`));
});
