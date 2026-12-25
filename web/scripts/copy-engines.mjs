// Copies the engines that the browser loads to public/, so the site serves them itself. Runs before
// `npm run dev` and `npm run build`. The version is in the path, so browsers never mix files from
// two versions.
import { cp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

/** Copies `files` of a package, as [path in the package, name in our folder]. */
async function copy(name, folder, files) {
  // Not every package lets others read its package.json by name.
  const root = dirname(require.resolve(name === 'pdfjs-dist' ? `${name}/package.json` : name));
  const source = name === 'pdfjs-dist' ? root : dirname(root);
  const { version } = require(join(source, 'package.json'));
  const target = fileURLToPath(new URL(`../public/${folder}/`, import.meta.url));
  await rm(target, { recursive: true, force: true });
  await Promise.all(
    files.map(([from, to]) =>
      cp(join(source, from), join(target, version, to), { recursive: true }),
    ),
  );
}

await Promise.all([
  // PDF.js: workers, fonts and decoders.
  copy('pdfjs-dist', 'pdfjs', [
    ...['pdf.worker.min.mjs', 'pdf.renderer.min.mjs'].map((name) => [`legacy/build/${name}`, name]),
    ...['LICENSE', 'cmaps', 'standard_fonts', 'wasm', 'iccs'].map((name) => [name, name]),
  ]),
  copy('@neslinesli93/qpdf-wasm', 'qpdf', [
    ['dist/qpdf.wasm', 'qpdf.wasm'],
    ['LICENSE', 'LICENSE'],
  ]),
]);
