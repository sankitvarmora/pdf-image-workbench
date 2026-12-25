import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    // The site has two root layouts, so app/global-not-found.tsx is the page for 404s.
    globalNotFound: true,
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
