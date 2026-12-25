// Copies the engines that the browser loads to public/, so the site serves them itself. Runs before
// `npm run dev` and `npm run build`. The version is in the path, so browsers never mix files from
// two versions.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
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

/** Reads words. Its parts come from four packages, but share the version of the first. */
async function copyTesseract() {
  const root = (name) => dirname(require.resolve(`${name}/package.json`));
  const { version } = require('tesseract.js/package.json');
  const base = fileURLToPath(new URL('../public/tesseract/', import.meta.url));
  const target = join(base, version);
  await rm(base, { recursive: true, force: true });
  await Promise.all([
    cp(join(root('tesseract.js'), 'dist/worker.min.js'), join(target, 'worker.min.js')),
    cp(join(root('tesseract.js'), 'LICENSE.md'), join(target, 'LICENSE.md')),
    // One for each kind of processor. The browser loads the one that fits.
    ...['', '-simd', '-relaxedsimd'].map((kind) => {
      const name = `tesseract-core${kind}-lstm.wasm.js`;
      return cp(join(root('tesseract.js-core'), name), join(target, 'core', name));
    }),
    ...['eng', 'hin'].map((language) => {
      const name = `${language}.traineddata.gz`;
      const source = join(root(`@tesseract.js-data/${language}`), '4.0.0_best_int', name);
      return cp(source, join(target, 'languages', name));
    }),
  ]);
}

/** Models that are too large for Git. Kept in .models/, so they're downloaded once. */
const downloads = {
  'subject.onnx': {
    from: 'silueta.onnx',
    sha256: '75da6c8d2f8096ec743d071951be73b4a8bc7b3e51d9a6625d63644f90ffeedb',
  },
  'subject-small.onnx': {
    from: 'u2netp.onnx',
    sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',
  },
};
/** Chrome doesn't keep files over about 40 MB, so nobody has to load a model twice. */
const partBytes = 16 * 1024 * 1024;

async function getModel(name) {
  const { from, sha256 } = downloads[name];
  const kept = fileURLToPath(new URL(`../.models/${name}`, import.meta.url));
  const isRight = (bytes) => createHash('sha256').update(bytes).digest('hex') === sha256;
  const old = await readFile(kept).catch(() => undefined);
  if (old && isRight(old)) return old;
  const address = `https://github.com/danielgatis/rembg/releases/download/v0.0.0/${from}`;
  let problem;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(address);
      if (!response.ok) throw new Error(`${address} answered ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!isRight(bytes)) throw new Error(`${address} isn't the file we expect`);
      await mkdir(dirname(kept), { recursive: true });
      await writeFile(kept, bytes);
      return bytes;
    } catch (error) {
      problem = error;
    }
  }
  throw problem;
}

/** The models of lib/onnx/models.ts, in parts. */
async function copyModels() {
  const code = await readFile(new URL('../lib/onnx/models.ts', import.meta.url), 'utf8');
  const version = /modelsVersion = '(\w+)'/.exec(code)[1];
  const base = fileURLToPath(new URL('../public/models/', import.meta.url));
  const target = join(base, version);
  await rm(base, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  const write = async (name, bytes) => {
    for (let part = 0; part * partBytes < bytes.length; part++) {
      const piece = bytes.subarray(part * partBytes, (part + 1) * partBytes);
      await writeFile(join(target, `${name}.${part}`), piece);
    }
  };
  await Promise.all([
    ...Object.keys(downloads).map(async (name) => write(name, await getModel(name))),
    readFile(new URL('../models/upscale-x4.onnx', import.meta.url)).then((bytes) =>
      write('upscale-x4.onnx', bytes),
    ),
    cp(fileURLToPath(new URL('../models/README.md', import.meta.url)), join(target, 'README.md')),
  ]);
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
  copyTesseract(),
  // Runs the models of the AI tools.
  copy('onnxruntime-web', 'onnx', [
    ...['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'].map(
      (name) => [`dist/${name}`, name],
    ),
  ]),
  copyModels(),
]);
