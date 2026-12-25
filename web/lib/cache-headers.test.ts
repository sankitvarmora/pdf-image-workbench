import { expect, it } from 'vitest';
import nextConfig from '../next.config';

it('lets browsers and CDNs keep the engines for a year', async () => {
  const rules = (await nextConfig.headers?.()) ?? [];
  const cacheOf = (source: string) =>
    rules.find((rule) => rule.source === source)?.headers.find(({ key }) => key === 'Cache-Control')
      ?.value;
  expect(cacheOf('/:engine(pdfjs|qpdf|tesseract|onnx|models)/:version/:path*')).toBe(
    'public, max-age=31536000, immutable',
  );
  // These have no version in their address, so a year would keep old ones.
  expect(cacheOf('/:folder(og|samples)/:path*')).toMatch(/max-age=86400,/);
});

it('serves our own scripts from the site, or no Web Worker starts', () => {
  expect(nextConfig.assetPrefix).toBeUndefined();
});
