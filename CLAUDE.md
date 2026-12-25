# Papertuck (pdf-image-workbench)

## Project summary

A privacy-first website of PDF and image tools, built for India first. Most tools run in the user's browser, so files never leave the device. The Go API is only for work a browser can't do well. "Papertuck" is a working name.

**Status:** all 25 tools are live. In the browser: Merge, Split, Compress, Organize, Protect, Sign, Edit and OCR PDF, PDF to JPG, JPG to PDF, HEIC to JPG, Crop, Edit, Rotate, Resize, Compress and Watermark image, Extract text, Remove background and Upscale image. On the server: Word, Excel, PowerPoint and HTML to PDF, and PDF to Word. Each live tool has a Hindi page at `/hi/<slug>`, and `/blog` has guides. `/about`, `/privacy` and `/terms` are drafts until a lawyer has reviewed them.

Read before building:

- `docs/PRD.md`: features, releases, limits
- `docs/ARCHITECTURE.md`: engines, licences, API, database, hosting
- `docs/DESIGN.md`: interface source of truth, with images in `docs/designs/`

## Rules

- The site is free for all, no auth or payments. Never add login, plans or paywalls.
- Never add a feature that needs an LLM API, such as chat, summaries or translation.
- Always follow `docs/DESIGN.md` and match the images in `docs/designs/`. If they disagree on a token or size, `DESIGN.md` wins.
- One feature per branch. Run lint + build before every commit.
- Update this file when you add a new pattern or command.
- Don't fill in anything listed under "Open decisions" in `DESIGN.md` or `ARCHITECTURE.md`. Ask.

## Stack

- **`/web`**: Next.js (App Router, Turbopack), React, TypeScript strict, Tailwind CSS 4, shadcn/ui, Lucide icons, ESLint, Prettier, Vitest. Needs Node 22.12 or later. Use npm.
- **`/api`**: Go standard library, go-redis, minio-go (S3 client), pdfcpu. Runs with Valkey and S3-compatible storage.

## Folder rules

```
api/                  Go service
  main.go             The API: config, server start and shutdown
  cmd/worker/         The worker: takes jobs from one queue
  cmd/direct/         The converter of the live site: a tool over one WebSocket, no queue or storage
  cmd/sandbox/        Runs LibreOffice or Tesseract for one worker, in a container with no network
  internal/config/    Settings from the environment, and limits.json
  internal/httpx/     Router, middleware, handlers, error answers
  internal/jobs/      Job type, and its state, queue and rate limits in Redis
  internal/worker/    Runs jobs, and the tool's own process
  internal/direct/    The converter's protocol, limits and deletion
  internal/expiry/    Deletes files after an hour, from the API and the workers
  internal/tools/     One file per server tool, listed in `All`
  internal/storage/   S3-compatible storage and signed URLs
  internal/scan/      Virus scan hook, and ClamAV
  internal/alert/     Telegram messages when a day or month gets costly
  internal/botcheck/  Bot check hook, and Cloudflare Turnstile
  docker-compose.yml  API, worker, Valkey, storage and ClamAV for local use
vercel.json           The live site: the web app, and the converter at /convert
.github/workflows/    CI: every check, on every push
test-files/           Samples for the browser tests, made by make_files.py
analytics/            Umami, which counts how tools are used, for local use and hosting
docs/                 PRD, architecture, design system, design images
web/
  app/                Routes, layouts and global CSS only
  app/(en)/           English pages. The folder name isn't in the address
  app/(hi)/hi/        Hindi pages, one for each live tool
  app/sitemap.ts, app/robots.ts  For search engines
  components/ui/      shadcn/ui primitives, restyled with our tokens
  app/(en)/[slug]/    "Not ready yet" page for planned tools and unbuilt site pages
  app/(en)/admin/     Status page for the owner, opened with the API's ADMIN_KEY
  app/(en)/dev/components/ Gallery of every component state (development only)
  app/(en)/dev/tool-page/  Dummy tool that shows the ToolPage template (development only)
  components/         Shared components made from the primitives
  components/layout/  Header, mega menu, phone menu, footer, and SiteDocument around every page
  content/blog/       Text of the guides, in MDX. mdx-components.tsx styles it
  content/legal/      Text of the about, privacy and terms pages, in MDX
  components/home/    Home page sections
  components/editor/  The bar, frame and tool buttons of every editor
  components/tool-page/ ToolPage template, and ToolSeo for the how-to and FAQ
  e2e/                Browser tests of every live tool, and accessibility.spec.ts for all pages
  features/<tool>/    One folder per tool. `merge-pdf` is the example to follow
  lib/                Helpers with no UI
  lib/tools.ts        The tools registry
  lib/home-content.ts Home page FAQ and quotes
  lib/tool-content.ts Search title, how-to steps and FAQ for each tool, by slug
  lib/tool-content-hi.ts The same in Hindi
  lib/tool-schema.ts  Structured data for tool pages
  lib/seo.ts          Public address, canonical links, hreflang, link previews
  lib/blog.ts         List of the guides
  lib/legal.ts        About, privacy and terms, and if they have been reviewed
  lib/i18n/           Languages, and hi.ts with the Hindi for shared text
  lib/tool-job.ts     Types for a tool's process function, and ToolError
  lib/analytics.ts    Anonymous counts of tool use. The only code that sends any
  lib/bot-check.ts    Invisible Turnstile check, for uploads to our server only
  lib/server-job.ts   Runs a tool on our server: upload, polling, download, cancel
  lib/direct-job.ts   The same with the converter, when NEXT_PUBLIC_CONVERTER_URL is set
  lib/ocr/            Reads the words in pictures and scanned pages, with tesseract.js
  lib/onnx/           Loads and runs the models of the AI tools
  lib/heic/           Reads HEIC photos, with the decoder of the device
  models/             The upscale model, and how the models were made
  lib/use-history.ts  Undo and redo, for the editors
  lib/worker-job.ts   Runs a tool's work in a Web Worker
  lib/pdf/            Opening, reading and writing PDFs, shared by the PDF tools
  lib/pdf/active-content.ts Takes scripts and programs out of the PDFs we make
  lib/security-headers.ts Content-Security-Policy and the other headers of every page
  lib/pdf/copy-pages.ts Makes a PDF from some pages of another, without a trace of the others
  lib/pdf/page-ranges.ts Reads pages that someone typed, such as 1-3, 5
  lib/pdf/read-pdf.ts Page count and preview of a PDF, for `readFile`. `keepPdf` keeps one open
  lib/pdf/use-page-images.ts Small pictures of the pages, drawn as they come into view
  lib/image/read-image.ts Small preview of a picture, for `readFile`
  lib/image/picture.ts Opens, draws and saves pictures in a worker. `editPictures` does several
  lib/image/formats.ts What image tools accept, and the type of a file by its first bytes
  lib/zip.ts          Puts several results in one ZIP
  lib/image/image-size.ts Size of a picture from its header, without opening it
  lib/file-name.ts    Makes a safe download name from what someone typed
  lib/pending-files.ts Hands a file to a tool, from the home page or another tool
  lib/disk-files.ts   Keeps large results in IndexedDB instead of memory
  lib/file-kind.ts    Tells if a file is a PDF, an image or HEIC
  scripts/make-og-images.mjs Makes the link previews in public/og/
  scripts/copy-engines.mjs Copies engines and models to public/ (not in Git)
  lib/site.ts         Site name and the non-tool pages the layout links to
  public/samples/     Our sample files for the home page drop zone
  src/config/limits.ts Usage limits, the same for every visitor and tool
  styles/tokens.css   Color tokens, light and dark
  tailwind.config.js  Maps tokens to Tailwind classes
```

`docs/ARCHITECTURE.md` section 5 shows an older layout (`apps/web`, `services/api`, pnpm, Turborepo). This layout replaces it.

## Coding standards

### Web

- TypeScript strict. No `any`, and no `@ts-ignore` without a reason beside it.
- Use Server Components by default. Add `'use client'` only where state, events or browser APIs need it.
- This Next.js version is newer than most training data. Read the matching guide in `web/node_modules/next/dist/docs/` before using a Next.js API.
- Use token classes only (`bg-surface`, `text-ink-muted`, `text-label`). Tailwind's default colors, font sizes, radii and shadows don't exist here. No hex values in components.
- Tokens switch between light and dark by themselves, so avoid `dark:` classes and opacity modifiers such as `bg-primary/50`.
- To change a token, edit `docs/DESIGN.md` first, then `styles/tokens.css` or `tailwind.config.js`.
- Merge classes with `cn()` from `@/lib/utils`. It knows our custom font sizes and shadows, so add new ones to it.
- Theme: `lib/theme.ts` sets `data-theme` on `<html>` before first paint and saves the choice in `localStorage`.
- shadcn/ui: generated components use class names we don't have (`bg-background`, `rounded-xl`, `text-sm`). Restyle each one to its `DESIGN.md` section, with every state, before using it.
- Links that look like buttons: put `buttonVariants()` from `@/components/ui/button-variants` on a `<Link>`.
- Self-host fonts, scripts and engines. Never send file names or contents anywhere. The one exception is Turnstile's script, which `lib/bot-check.ts` loads when a server tool uploads. Never load it for a browser tool.

### Tools and shared components

- `lib/tools.ts` is the only list of tools. The navbar, phone menu, footer, home grid, all-tools page and `[slug]` route all read from it. Never list tools anywhere else.
- To ship a tool: add `app/(en)/<slug>/page.tsx`, add its search title and description, how-to and FAQ to `lib/tool-content.ts` (the page exports `metadata = toolMetadata(slug)`), and change its `status` from `planned` to `live`. Then do its Hindi page (see "Search engines and languages"), run `npm run og-images`, and write its browser test (see `web/e2e/README.md`). For a site page, add its route and take it out of `sitePages` in `lib/site.ts`.
- Each tool's `accepts` in `lib/tools.ts` decides which files the home page suggests it for. `popularSlugs` there sets the Popular tools row.
- The home page has placeholders in [BRACKETS] in `lib/home-content.ts`. Replace them with real content before launch, never with made-up quotes or answers.
- Next.js keeps pages you left in the document, hidden. When you search the document for an element, check `checkVisibility()`, and don't let `:has()` match a hidden page.
- `e2e/accessibility.spec.ts` checks every page with axe at 375px and 1440px, in light and dark: names, contrast, sideways scrolling and 44px targets. It also uses the site by keyboard. Live tools are in it by themselves. Add other new pages to its list.
- Category colors come from `lib/category-classes.ts`, because Tailwind can't find names built from pieces.
- Build every tool page with `ToolPage` (below). Don't rebuild its states from `FileDropzone`, `ProgressState` and the rest.
- When you add or change a component, show every state in `app/(en)/dev/components/gallery.tsx` and check light, dark and 320px wide.
- Icons are functions, so a Server Component can't pass a `Tool` to a Client Component. Pass the slug, or import the registry in the client file.
- Leave `partialPrefetching` off in `next.config.ts`. With it on, unknown addresses return 200 instead of 404.
- Privacy lines on the home page and in the footer must be true for every live tool, and some use the server. See `DESIGN.md` section 12.

### ToolPage

`ToolPage` runs a whole tool: empty, files added, processing (or an error), done. A tool supplies its options and its `process` function. `app/(en)/dev/tool-page/` is a working example, at `/dev/tool-page`.

```tsx
// features/merge-pdf/merge-pdf.tsx
'use client';

export function MergePdf() {
  return (
    <ToolPage
      tool={getTool('merge-pdf')}
      accept=".pdf,application/pdf"
      acceptLabel="PDF"
      fileNoun="PDFs"
      minFiles={2}
      reorderable
      readFile={readPdf} // page count and preview, throws if damaged
      Options={MergeOptions} // gets { value, onChange, files }
      defaultOptions={{ name: 'merged' }}
      describeOptions={(options) => `${options.name}.pdf`}
      process={mergePdfs} // (files, options, { signal, onProgress }) => Promise<File>
      verb={{ action: 'Merge', working: 'Merging' }}
      steps={['Reading the pages', 'Writing the new file']}
      resultNoun="PDF"
    />
  );
}

// app/(en)/merge-pdf/page.tsx (Server Component)
<MergePdf />
<ToolSeo tool={getTool('merge-pdf')} />
```

- Limits come from `src/config/limits.ts`: file size, files per job, pages per PDF and pixels per picture. `ToolPage` and `FileDropzone` apply them, so tools don't check them again. Never write the numbers anywhere else. Set `maxFiles={1}` on a tool that takes one file.
- The page limit needs `readFile` to return `pages`, so every tool that takes PDFs must have it.
- `process` gets the files in the order shown and returns one `File`, whose name is the download name. Return a ZIP for several outputs.
- In `process`, stop when `signal` aborts, report only real progress, and throw `ToolError` with a message written for the person. Other errors show a general message.
- Leave out `Options` for a tool with no settings. Its panel then shows only the button. `defaultOptions` is still needed, such as `{}`.
- `checkOptions(options, files)` turns the button off and says why, such as an empty field. `describeResult` fills the band on the done screen, and its `note` says what the person should know about the result.
- `Result` shows something under the download on the done screen, such as the words of Extract text. It gets `output`.
- The done screen suggests next tools and passes them the finished file. `ToolPage` does this by itself. `nextSlugs` in `lib/tools.ts` sets which tools and their order. Live tools come first, and planned ones show "Not ready yet".
- Results over 20 MB move to IndexedDB (`lib/disk-files.ts`) and are deleted when the tab closes. Don't store files anywhere else.
- A tool where people work on the file by hand gives `Editor` in place of `Options`, with `maxFiles={1}`. It gets `EditorProps`, and builds its page with `EditorFrame` and `EditorTool`. Each `onChange` is one step to undo, so call it when a drag ends, not during it. The result downloads by itself. `features/organize-pdf` is the example, and `features/edit-pdf/page-editor.tsx` makes both Edit and Sign PDF. In browser tests use `openEditor`, `pressTool` and `saveFrom`.
- A tool that sends files anywhere must set `serverNotice`: what is sent, where, and when it is deleted. Otherwise the page says "Your files stay on your device".
- For a server tool: call `runServerJob` in `process`, and pass `serverNotice` and `serverSteps(...)` from `lib/server-job.ts`. Set `onServer: true` in `lib/tools.ts`, which adds it to the list on the home page. `features/office-to-pdf` is the example. Set `showsPercent` only if the Go tool reports real progress.
- While a tool does something other than its verb, report `action` in `onProgress`, such as "Uploading". It becomes the title.
- Import `lib/tool-content.ts` only from Server Components, so its text stays out of the browser's JavaScript. FAQ answers must be true of the built tool. A test fails if a live tool has no entry.
- `ToolSeo` also writes the structured data.

### Search engines and languages

- Every page that people should find sets its metadata with `pageMetadata` from `lib/seo.ts`, or `toolMetadata` for a tool. Never write `openGraph` or `alternates` by hand: Next.js replaces them whole. Pages that aren't ready stay `noindex` and out of the sitemap.
- Tool titles end in ": free, no signup", up to 48 characters. Tests check this.
- Hindi page of a tool: copy the English `page.tsx` to `app/(hi)/hi/<slug>/`, pass `'hi'` to `toolMetadata` and `language="hi"` to `ToolSeo`, add the text to `lib/tool-content-hi.ts`, and its other text to `lib/i18n/hi.ts`.
- Text in shared components and tools is written in English, and passed through `t` where it's shown: `useLanguage()` in Client Components, `translatorFor(language)` in Server Components. The English text is the key in `hi.ts`. A new or changed text, also a message in the Go API, needs its Hindi there. Tests catch most that are missing, but not texts put together from pieces, so look at the Hindi page too.
- Shared components such as `Select`, `Input`, `Toast` and `ProgressState` translate what they get. Pass them English.
- Import `hindi-provider.tsx` only in the Hindi layout and `translator.ts` only in Server Components, so English pages don't load the Hindi.
- Link to a tool with `toolHref(tool, language)`.
- To add a guide: write `content/blog/<slug>.mdx`, add it to `lib/blog.ts`, and run `npm run og-images`. Markdown tables don't work. Facts need a source, and rules of exams need the date they were checked.
- Tests need the slugs, titles and pictures to match, so run `npm test`.

### About, privacy and terms

- They must be true of the code. When you change what is sent, kept, logged, counted or deleted, or add an outside service, change `content/legal/` and `docs/LEGAL_REVIEW.md` in the same branch.
- Never fill in a [BRACKET] by guessing, and never set `legalReviewed` in `lib/legal.ts` to true yourself. The owner decides that after the review.
- Lists of tools and limits come from the code. Wrap a part that depends on a setting in `<When is={...}>`.

### Analytics and cookies

- `ToolPage` counts every tool by itself, through `lib/analytics.ts`. A new tool needs nothing.
- Never send a file name, a message, an exact size or anything about the person. The functions there take a tool and numbers only. Keep it so, and list a new event in `analytics/README.md`.
- Don't add Umami's own script: it sends far more than we want.
- The site has no cookie banner. So set no cookies, and save nothing on the device to recognize someone. `lib/cookie-free.test.ts` checks the web and Go code. If it fails, ask before changing its lists.

### Security

- The Content-Security-Policy refuses every address that isn't in `lib/security-headers.ts`. If a feature needs a new one, ask first: the list keeps our promise about files. The browser tests fail when a page needs an address that is refused.
- A tool that writes a PDF from an upload must take out scripts: `removeActive` or `isActive` from `lib/pdf/active-content.ts` in the browser, `removeScripts` in Go.
- Never show a file from a visitor as a page or put its text in as HTML. No SVG in `<img>`, `<object>` or `<iframe>`.
- Keys for local use start with `local-`, so a public API refuses them.
- Text from a tool or a program is as unsafe as the file it opened. Pass on only the codes in `internal/jobs/job.go`, and limit how much you read.

### Costs

- Build a tool in the browser if it can run there. If it needs the server, say why in `docs/ARCHITECTURE.md` section 2.6.1.
- Serve engines and WASM files from a folder with their version in its name, with the one-year rule in `next.config.ts`, and load them from `NEXT_PUBLIC_ASSETS_URL` (see `lib/pdf/read-pdf.ts`). Never set `assetPrefix`: it stops our Web Workers.
- The status page has no login, only `ADMIN_KEY`. Send the key only in a header, and never save or log it. The page shows counts, never a job or a visitor.
- New jobs are counted by `jobs.Store.Enqueue`. A new server tool needs nothing.

### Tool engines

- Run heavy work in a Web Worker: `runWorker` in the tool, `handleJob` in `features/<tool>/<name>.worker.ts`. Cancel stops the worker. A `ToolError` thrown in the worker reaches the page with its message.
- Keep the work itself in a file with no browser code, such as `features/merge-pdf/merge.ts`, so Vitest can test it.
- Every tool that takes PDFs uses `readPdf` as its `readFile`. It turns away files with a password (even one that only blocks editing) and damaged files, and reads one file at a time.
- Every tool that takes images uses `readImage` as its `readFile`. Never put a full-size picture in an `<img>`: twenty 12 MP photos take over 600 MB.
- An image tool works on every picture with `editPictures` in its worker, from `lib/image/picture.ts`, and keeps the kind of file. `features/rotate-image/` is the smallest example.
- PDF.js starts a worker of its own, so draw pages with it from the page, as in `features/pdf-to-jpg/`.
- Return file contents from a worker as a `Blob`, never as a buffer. Receiving a large buffer freezes the page.
- Handle input files one at a time, and let each one go before the next. `PdfWriter` in `lib/pdf/` writes a PDF in pieces, so use it in place of pdf-lib's `save`.
- PDF.js draws and reads, pdf-lib writes. Use PDF.js's legacy build, for older phones. PDF.js files are served from `/pdfjs/<version>/`, never from a CDN.
- Don't use pdf-lib's `copyPages` or its error classes with `instanceof`. `copyPages` breaks links between pages, and `instanceof` never matches. `copyPages` in `lib/pdf/copy-pages.ts` does it properly, and `PageCopier` beside it if you need more.
- Open PDFs in a worker with `readBytes` and `openPdf` from `lib/pdf/`. Make pictures with `OffscreenCanvas`, and pass the encoder in, so Vitest can test the rest without a browser. `features/compress-pdf/` is the example.
- Test PDF tools on files from several programs in a real browser too. Programs wrap pictures and pages in filters that our own test files don't have.
- `features/protect-pdf/` runs qpdf in a worker. `next.config.ts` gives it empty `fs`, `path` and `crypto`, because it asks for them in the browser too. Pass it settings in a file, so a password can't become an option.
- Read text with `lib/ocr/`, and run a model with `lib/onnx/run-model.ts`, always in a worker with one thread. A new model needs a licence that allows commercial use, a row in `web/models/README.md` and its hash in `copy-engines.mjs`.
- Never ship a HEVC decoder, such as libheif. It has patents (ADR-4). `lib/heic/` uses the one of the device.
- Items on a page (`features/edit-pdf/items.ts`) are in points from the top left of the page as it's shown. `pageSpace` turns that into places in the file, also on turned and cropped pages.
- In a merged file, attachments, accessibility tags and signatures' validity are lost.

### Go

- Format with `gofmt`. Keep handlers small and in `internal/`.
- Return errors up to `main`. Log with `log/slog`, and never log file names or contents.
- Prefer table-driven tests next to the code.
- To add a server tool: write a `Tool` in `internal/tools/` with the slug from `web/lib/tools.ts`, and add it to `All`. `Run` returns a `jobs.Failure` for a problem the person can fix. The worker does the rest: download, scan, time limit, upload, deletion.
- The converter (`cmd/direct`) runs every tool with `Engine` `office`. It must finish within 2 minutes and use no other service. A tool must work there and in the job service.
- A tool runs in a process of its own, which the worker starts from its own program. Don't run tools in the worker's process, and don't give them our environment.
- Set the tool's `Engine`. A tool that starts other programs belongs in a sandbox (`office` or `ocr`), never in `GoEngine`. Its programs go in that target of `api/Dockerfile`. Never give a sandbox a network or keys, or let two workers share one.
- Tests of real engines skip themselves where the programs aren't installed. Run them in the images: see `api/README.md`.
- A job is reserved with `POST /jobs` before its files are sent. Put new limits in `reserve` in `create_job.go`, so nobody uploads a file that is then refused.
- Every refusal needs a `detail` that says what happened and what to do, such as "Please wait a few minutes, then try again." Never show a status code.
- A tool that opens a new kind of file must check it for abuse first: how much it unpacks to, how many pixels its pictures have (`pixelsOf`) and how many pages. Don't trust the sizes that the file gives. See `docs/ARCHITECTURE.md` section 9.2 and 9.4.
- Storage keys must start with `job.Prefix()`. The sweep reads the time in it to delete files, so a file with another key stays for ever.
- Only the latest attempt of a job may change it. Change jobs through `jobs.Store`, never with other Redis commands.
- After a change in `web/src/config/limits.ts`, run `npm run export-limits` in `web/`. A test fails if you forget.
- New settings go in `internal/config/config.go` and `api/.env.example`.
- Tests use `jobstest` (Redis and a clock that stands still) and `storagetest` (files in memory). They need nothing installed.

### Dependencies

- No AGPL anywhere. No GPL or non-commercial licences in browser code. See `docs/ARCHITECTURE.md` section 3.

## Commands

In `/web`:

| Command | Does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server on http://localhost:3000. Server tools also need the API, at `NEXT_PUBLIC_API_URL` (default http://localhost:8080). Component gallery at `/dev/components`, dummy tool at `/dev/tool-page` |
| `npm run copy-engines` | Copy PDF.js, qpdf, Tesseract, ONNX Runtime and the models to `public/`. `dev` and `build` run it for you |
| `npm run og-images` | Make the link previews and the iPhone icon. Needs Chrome, or its path in `CHROME_PATH` |
| `npm run export-limits` | Copy `src/config/limits.ts` to the API |
| `npm run lint` | ESLint, warnings fail |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest |
| `npm run e2e` | Browser tests, after `npm run build` and with the API running. `-- --project browser` needs no API. `SITE_TO_TEST=https://…` tests a live site |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npx shadcn@latest add <name>` | Add a shadcn/ui component, then restyle it |
| `npm run format` | Prettier, writes changes |
| `npm run format:check` | Prettier, check only |

In `/analytics`:

| Command | Does |
|---|---|
| `docker compose up` | Umami on http://localhost:3001. See its README for the setup |

In `/api`:

| Command | Does |
|---|---|
| `docker compose up --build` | The whole job service on http://localhost:8080. Check: `curl localhost:8080/readyz` |
| `docker compose up --build api office-worker office-sandbox` | Only one engine |
| `docker compose --profile direct up --build direct` | The converter on http://localhost:8090. Build the site with `NEXT_PUBLIC_CONVERTER_URL=http://localhost:8090/convert` |
| `docker compose down -v` | Stop it, and delete its files |
| `go run .` | Only the API. Needs Redis and S3, see `.env.example` |
| `go run ./cmd/worker` | Only the worker. Needs the same |
| `go vet ./...` | Lint |
| `go test ./...` | Tests. Set `TEST_S3_ENDPOINT` to also test a real storage |
| `go build ./...` | Check that both programs build |

Before every commit:

```bash
(cd web && npm run lint && npm run build) && (cd api && go vet ./... && go build ./... && go test ./...)
```
