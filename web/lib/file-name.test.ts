import { describe, expect, it } from 'vitest';
import { swapExtension, toFileName } from './file-name';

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

it.each([
  ['report.docx', 'pdf', '', 'report.pdf'],
  ['रिपोर्ट.v2.docx', 'pdf', '', 'रिपोर्ट.v2.pdf'],
  ['scan.pdf', 'pdf', '-searchable', 'scan-searchable.pdf'],
  ['.docx', 'pdf', '', 'converted.pdf'],
])('names the result of %s', (name, extension, ending, expected) => {
  expect(swapExtension(name, extension, ending)).toBe(expected);
});
