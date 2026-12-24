import { describe, expect, it } from 'vitest';
import { limits, maxFileBytes } from '../src/config/limits';
import { describeRejected, isAccepted, splitFiles } from './accept-files';

function fileOfSize(name: string, size: number) {
  return Object.defineProperty(new File([], name), 'size', { value: size });
}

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
    expect(splitFiles([pages, pdf], '.pdf')).toEqual({
      accepted: [pdf],
      rejected: [pages],
      tooLarge: [],
    });
  });

  it('accepts a file at the size limit and refuses one over it', () => {
    const atLimit = fileOfSize('a.pdf', maxFileBytes);
    const over = fileOfSize('b.pdf', maxFileBytes + 1);
    const check = splitFiles([atLimit, over], '.pdf');
    expect(check).toEqual({ accepted: [atLimit], rejected: [], tooLarge: [over] });
    expect(describeRejected(check, 'PDF')).toEqual({
      title: 'b.pdf is too large',
      message: `Each file can be up to ${limits.maxFileMB} MB. We kept the other 1 file.`,
    });
  });

  it('has nothing to say when every file is fine', () => {
    expect(describeRejected(splitFiles([], '.pdf'), 'PDF')).toBeUndefined();
  });
});
