// @vitest-environment node
import createQpdf from '@neslinesli93/qpdf-wasm';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { PDFDocument } from 'pdf-lib';
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { checkPassword, differentHint, longHint, shortHint } from './password';
import { protectFile, type Qpdf } from './protect';

const wasm = createRequire(import.meta.url).resolve('@neslinesli93/qpdf-wasm/dist/qpdf.wasm');
const loadQpdf = () => createQpdf({ locateFile: () => wasm }) as Promise<Qpdf>;

async function open(bytes: ArrayBuffer, password?: string) {
  const task = getDocument({
    data: new Uint8Array(bytes.slice(0)),
    password,
    verbosity: VerbosityLevel.ERRORS,
  });
  try {
    return (await task.promise).numPages;
  } finally {
    await task.destroy();
  }
}

describe('protectFile', () => {
  // The last ones would mean something to qpdf if they weren't passed in a file.
  it.each(['meena123', 'पासवर्ड', 'two words', '--decrypt', '@/in.pdf'])(
    'locks a file with "%s"',
    async (password) => {
      const path = new URL('../../../test-files/pdf/normal.pdf', import.meta.url);
      const file = new File([await readFile(path)], 'normal.pdf');
      const result = await protectFile(file, password, loadQpdf, () => {});
      expect(result.name).toBe('normal-protected.pdf');
      const bytes = await result.arrayBuffer();
      await expect(open(bytes)).rejects.toThrow(/password/i);
      await expect(open(bytes, `${password}x`)).rejects.toThrow(/password/i);
      expect(await open(bytes, password)).toBe(2);
      // AES-256, and not one of the older kinds.
      expect(Buffer.from(bytes).toString('latin1')).toMatch(/\/R 6\b/);
    },
  );

  it('takes scripts out first', async () => {
    const document = await PDFDocument.create();
    document.addPage();
    document.addJavaScript('hello', 'app.alert("hello")');
    const file = new File([Uint8Array.from(await document.save())], 'script.pdf');
    const result = await protectFile(file, 'meena123', loadQpdf, () => {});
    const task = getDocument({
      data: new Uint8Array(await result.arrayBuffer()),
      password: 'meena123',
    });
    expect(await (await task.promise).getJSActions()).toBeNull();
    await task.destroy();
  });

  it('says so when the file is damaged', async () => {
    const file = new File(['not a PDF'], 'bad.pdf');
    await expect(protectFile(file, 'meena123', loadQpdf, () => {})).rejects.toThrow(/damaged/);
  });
});

it('checks passwords', () => {
  expect(checkPassword('12345', '12345')).toBe(shortHint);
  expect(checkPassword('123456', '123457')).toBe(differentHint);
  expect(checkPassword('123456', '123456')).toBeUndefined();
  expect(checkPassword('123456')).toBeUndefined();
  expect(checkPassword('क'.repeat(43))).toBe(longHint);
});
