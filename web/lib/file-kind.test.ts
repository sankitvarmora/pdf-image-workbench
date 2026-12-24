import { expect, it } from 'vitest';
import { fileKind } from './file-kind';

it.each([
  ['merged.pdf', 'application/pdf', 'pdf'],
  ['photo.JPG', '', 'image'],
  ['photo.heic', '', 'heic'],
  ['pages.zip', 'application/zip', undefined],
])('knows what %s is', (name, type, kind) => {
  expect(fileKind({ name, type })).toBe(kind);
});
