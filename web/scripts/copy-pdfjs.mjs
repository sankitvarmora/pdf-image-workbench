// Copies the PDF.js worker, fonts and decoders to public/pdfjs/, so the site serves them
// itself. Runs before `npm run dev` and `npm run build`. The version is in the path, so
// browsers never mix files from two versions.
import { cp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const manifest = require.resolve('pdfjs-dist/package.json');
const source = dirname(manifest);
const target = fileURLToPath(new URL('../public/pdfjs/', import.meta.url));
const versioned = join(target, require(manifest).version);

await rm(target, { recursive: true, force: true });
await Promise.all([
  cp(join(source, 'legacy/build/pdf.worker.min.mjs'), join(versioned, 'pdf.worker.min.mjs')),
  ...['LICENSE', 'cmaps', 'standard_fonts', 'wasm', 'iccs'].map((name) =>
    cp(join(source, name), join(versioned, name), { recursive: true }),
  ),
]);
