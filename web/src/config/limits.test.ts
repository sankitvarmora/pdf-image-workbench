import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { limits } from './limits';

test('the API has the same limits (run `npm run export-limits`)', () => {
  const file = new URL('../../../api/internal/config/limits.json', import.meta.url);
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual(limits);
});
