import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'public/pdfjs/**',
    'public/qpdf/**',
    'public/tesseract/**',
    'public/onnx/**',
    'next-env.d.ts',
  ]),
  globalIgnores(['test-results/**', 'playwright-report/**']),
]);
