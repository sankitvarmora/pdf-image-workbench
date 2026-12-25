import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Playwright runs the tests in e2e/.
  test: { exclude: ['**/node_modules/**', '**/.next/**', 'e2e/**'] },
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
});
