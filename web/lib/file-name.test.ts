import { describe, expect, it } from 'vitest';
import { toFileName } from './file-name';

describe('toFileName', () => {
  it.each([
    ['merged', 'merged.pdf'],
    ['report.PDF', 'report.pdf'],
    ['', 'merged.pdf'],
    ['.pdf', 'merged.pdf'],
    [' ../a:b?  ', 'a b.pdf'],
    ['v1.2 final', 'v1.2 final.pdf'],
    ['मार्कशीट', 'मार्कशीट.pdf'],
  ])('turns %j into %j', (typed, name) => {
    expect(toFileName(typed, 'pdf', 'merged')).toBe(name);
  });
});
