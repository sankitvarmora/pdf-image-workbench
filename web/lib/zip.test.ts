import { strFromU8, unzipSync } from 'fflate';
import { expect, it } from 'vitest';
import { uniqueNames, zipFiles } from './zip';

it('gives files with the same name another one', () => {
  expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg', 'a (2).jpg', 'b'])).toEqual([
    'a.jpg',
    'A (2).jpg',
    'a (3).jpg',
    'a (2) (2).jpg',
    'b',
  ]);
});

it('keeps every file whole, with names in any script', async () => {
  const zip = await zipFiles([new File(['one'], 'a.txt'), new File(['दो'], 'फ़ाइल.txt')], 'all.zip');
  expect(zip.name).toBe('all.zip');
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  expect(Object.entries(entries).map(([name, bytes]) => [name, strFromU8(bytes)])).toEqual([
    ['a.txt', 'one'],
    ['फ़ाइल.txt', 'दो'],
  ]);
});
