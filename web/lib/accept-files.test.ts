import { describe, expect, it } from 'vitest';
import { isAccepted, splitFiles } from './accept-files';

describe('isAccepted', () => {
  it.each([
    ['a.PDF', '', '.pdf', true],
    ['a.heic', '', 'image/*,.heic', true],
    ['a.png', 'image/png', 'image/*', true],
    ['a', 'application/pdf', '.pdf, application/pdf', true],
    ['notes.pages', '', '.pdf,image/*', false],
    ['image.txt', 'text/plain', 'image/*', false],
    ['anything', '', '', true],
  ])('%s (%s) against "%s" is %s', (name, type, accept, expected) => {
    expect(isAccepted({ name, type }, accept)).toBe(expected);
  });
});

describe('splitFiles', () => {
  it('keeps the good files and returns the rest', () => {
    const pdf = new File([], 'a.pdf', { type: 'application/pdf' });
    const pages = new File([], 'notes.pages');
    expect(splitFiles([pages, pdf], '.pdf')).toEqual({ accepted: [pdf], rejected: [pages] });
  });
});
