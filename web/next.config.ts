import createMDX from '@next/mdx';
import type { NextConfig } from 'next';
import { securityHeaders } from './lib/security-headers';

// How long browsers and CDNs keep the files in public/. Next.js already keeps its own files in
// /_next/static for a year. Don't set `assetPrefix`: from another address, our Web Workers don't
// start, and no tool works.
const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  experimental: {
    // The site has two root layouts, so app/global-not-found.tsx is the page for 404s.
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders(process.env, process.env.NODE_ENV === 'development'),
      },
      // The engines and models that tools load, with their WASM files. The version is in the address, so they never change.
      {
        source: '/:engine(pdfjs|qpdf|tesseract|onnx|models)/:version/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
          // For NEXT_PUBLIC_ASSETS_URL, which serves them from another address.
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
        ],
      },
      // Their names stay the same when they change, so browsers and CDNs ask again after a day.
      {
        source: '/:folder(og|samples)/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // The site is free, so there is no pricing page.
      { source: '/pricing', destination: '/', permanent: true },
      // Only the tools have Hindi pages so far.
      { source: '/hi', destination: '/', permanent: false },
    ];
  },
  turbopack: {
    resolveAlias: {
      fs: { browser: './lib/empty-module.ts' },
      path: { browser: './lib/empty-module.ts' },
      crypto: { browser: './lib/empty-module.ts' },
    },
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

// Lets lib/blog.ts load the guides in content/blog/.
export default createMDX()(nextConfig);
