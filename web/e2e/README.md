# Browser tests

Each test uses a tool as a person does: add a file from [test-files](../../test-files), set options, press the button, download. Then it opens the download and checks its pages, text and pictures.

1. Get the browser, once:

   ```bash
   npx playwright install chromium
   ```

2. Start the API, in `/api`. The tools that run in the browser don't need it:

   ```bash
   docker compose up --build --wait
   ```

3. Build the site and run the tests, in `/web`:

   ```bash
   npm run build
   ```

   ```bash
   npm run e2e
   ```

`npm run e2e -- --project browser` runs only the tools that need no API. `CHROME_PATH` uses a browser you have already.

To test a site that is live, such as after a new version went out, give its address. It starts nothing here, and skips what needs the job API:

```bash
SITE_TO_TEST=https://pdf-image-workbench.vercel.app npm run e2e
```

To test with the converter in place of the job API, start it with `docker compose --profile direct up --build direct` in `/api`, and set `NEXT_PUBLIC_CONVERTER_URL=http://localhost:8090/convert` for the build and for the tests.

The API allows 60 jobs in 10 minutes, and one run needs about 20. So after three runs in a row, wait, or start it with `RATE_LIMIT_JOBS=1000`.

## Accessibility

`accessibility.spec.ts` checks every page with [axe](https://github.com/dequelabs/axe-core), on a phone and a wide screen, in light and dark. It also finds sideways scrolling and controls under 44px, and uses the site by keyboard. It can't hear what a screen reader says, so try big changes with one too, such as NVDA, VoiceOver or TalkBack.

## Add a tool

Write `<slug>.spec.ts`, with the helpers in `tool.ts` and `read-result.ts`, and add it to a project in `playwright.config.ts`. `merge-pdf.spec.ts` is the example. Test a normal file, each option, a large file, and files that it must refuse. For a tool in the browser, use `watchForUploads`, which fails if anything is sent. A Vitest test fails if a live tool has no browser test.
