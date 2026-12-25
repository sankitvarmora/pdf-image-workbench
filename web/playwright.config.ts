import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);
/** Tests a site that is live already, such as after a new version went out. */
const liveSite = process.env.SITE_TO_TEST;

/** Runs every tool in a real browser, against the production build. See e2e/README.md. */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  fullyParallel: true,
  // The API takes 3 jobs at a time from one address.
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: isCI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: liveSite ?? 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  projects: [
    {
      name: 'browser',
      testMatch: [
        'merge-pdf.spec.ts',
        'compress-pdf.spec.ts',
        'split-pdf.spec.ts',
        'pdf-to-jpg.spec.ts',
        'jpg-to-pdf.spec.ts',
        'rotate-image.spec.ts',
        'resize-image.spec.ts',
        'compress-image.spec.ts',
        'add-watermark.spec.ts',
        'organize-pdf.spec.ts',
        'protect-pdf.spec.ts',
        'crop-image.spec.ts',
        'edit-image.spec.ts',
        'sign-pdf.spec.ts',
        'edit-pdf.spec.ts',
        'ocr-pdf.spec.ts',
        'extract-text.spec.ts',
        'remove-background.spec.ts',
        'upscale-image.spec.ts',
        'heic-to-jpg.spec.ts',
        'security.spec.ts',
        'accessibility.spec.ts',
      ],
    },
    // These need the API and its engines too.
    {
      name: 'server',
      testMatch: ['office-to-pdf.spec.ts', 'pdf-to-word.spec.ts', 'html-to-pdf.spec.ts'],
      timeout: 180_000,
    },
  ],
  webServer: liveSite
    ? undefined
    : {
        command: 'npm start',
        url: 'http://localhost:3000',
        reuseExistingServer: !isCI,
      },
});
