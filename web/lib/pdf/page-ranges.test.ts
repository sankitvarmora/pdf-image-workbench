import { describe, expect, it } from 'vitest';
import { pagesIn, parseRanges, rangeHint } from './page-ranges';

describe('parseRanges', () => {
  it.each([
    ['5', [[5, 5]]],
    ['1-3, 5', [[1, 3], [5, 5]]], // prettier-ignore
    [' 2 – 4 ;7,', [[2, 4], [7, 7]]], // prettier-ignore
  ])('reads %j', (typed, ranges) => {
    expect(parseRanges(typed, 10)).toEqual(ranges);
  });

  it.each(['', ' , ', '0', '3-1', '1-11', 'all', '1-2-3', '1.5', '-3'])('refuses %j', (typed) => {
    expect(parseRanges(typed, 10)).toBeUndefined();
  });

  it('counts pages from 0', () => {
    expect(pagesIn([2, 4])).toEqual([1, 2, 3]);
  });

  it('has a hint for a file with one page', () => {
    expect(rangeHint(1)).toBe('Type pages such as 1-3, 5.');
  });
});
