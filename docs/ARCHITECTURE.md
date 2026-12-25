# [Website name] — Technical Architecture

| | |
|---|---|
| **Status** | Draft v1.0 |
| **Last updated** | 24 Dec 2026 |
| **Companion doc** | `docs/PRD.md` (feature IDs, releases and limits come from there) |
| **Stack** | Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Go · PostgreSQL |

---

## 1. Architecture at a glance

The architecture is **browser-first**. Every tool that can run well on the user's device runs there, in a Web Worker, using JS/WASM engines. The Go backend handles only what browsers can't do well: conversion of Office files and web pages.

The site is free for everyone, with no accounts, plans or payments, so nothing here identifies a visitor. The limits are the same for all (§1.2).

```
                          ┌──────────────────────────── User's browser ────────────────────────────┐
                          │  Next.js UI (React, shadcn/ui)                                         │
                          │     │  postMessage (Comlink)                                           │
                          │     ▼                                                                  │
                          │  Web Workers ── engines: pdf-lib · PDF.js · qpdf.wasm · jSquash ·      │
                          │                 pica · tesseract.js · OpenCV.js · onnxruntime-web      │
                          │  Service worker (Serwist): caches app shell + engines → offline        │
                          └───────┬──────────────────────────────┬─────────────────────────────────┘
                                  │ HTML/JS (SSG)                │ only for ☁️ tools                   
                                  ▼                              ▼
              ┌──────────────────────────────┐    ┌───────────────────────────────────────────────┐
              │ Vercel (Next.js, SSG/ISR)    │    │ DigitalOcean BLR1 (Bangalore)                  │
              │ Cloudflare DNS/WAF           │    │  Load balancer → Go API (stateless, ×2)        │
              │ Cloudflare R2 + CDN:         │    │  Go workers (queue in Redis/Valkey)            │
              │  WASM engines, ML models,    │    │  Sandboxes: LibreOffice, Tesseract (no network)│
              │  OCR language data           │    │  OCR/structure worker (Python, V1/V2)          │
              └──────────────────────────────┘    │  Managed PostgreSQL                            │
                                                  │  Spaces (S3): job files, auto-deleted ≤ 1 h    │
                                                  └───────────────────────────────────┬────────────┘
                                                                                      │
                                                                         Sentry · Umami · uptime
```

### 1.1 Key decisions

| # | Decision | Why |
|---|---|---|
| D1 | Local processing by default; server only when needed | PRD differentiator #1. It also cuts server cost: most traffic costs us only static bandwidth. |
| D2 | Engines run in **Web Workers** behind one `Engine` interface | Keeps the UI responsive (INP ≤ 200 ms). Engines can be swapped without UI changes. |
| D3 | Engines and models are served from **R2 + CDN**, not Vercel | Large, immutable files. Avoids Vercel bandwidth overage. Cached forever by the service worker. |
| D4 | One **tool registry** (TypeScript, exported as JSON for Go) | Single source of truth for slugs, categories, processing mode and release. |
| D5 | Go monolith (API + workers from one codebase, three binaries: API, worker, sandbox) | Simple to run and deploy. Split later only if needed. |
| D6 | Queue and job state in **Redis** (Valkey), not Postgres | Jobs live for an hour at most, and Redis deletes them by itself. The same Redis holds the rate limits. Server tools then need no database. |
| D7 | Uploads go **through the API**, downloads come straight from object storage by signed URL | One request makes a job, and a file is checked before it is stored. The cost is that the API carries the uploads. |
| D8 | Host the backend in **India (Bangalore)** | Latency for Indian users; data-residency story for privacy-conscious offices. |
| D9 | **No feature that needs an LLM** | Decided December 2026. No document text goes to another company, and there is no cost per request. |
| D10 | **No AGPL** code anywhere. **No GPL/non-commercial** code shipped to the browser | Licence policy, §3. |

### 1.2 Usage limits

The same limits apply to every visitor and every tool (PRD §7).

| Limit | Value |
|---|---|
| Max file size | 100 MB per file |
| Max files per job | 20 |
| Max pages | 500 per PDF |
| Max picture | 100 megapixels, on its own or inside a file |

- The numbers live only in `web/src/config/limits.ts`. Every tool reads them from there.
- The browser checks them before any work starts. The API checks the same numbers again, because a request can skip the browser. `npm run export-limits` in `web/` copies them to the API, and a test fails if the two differ.
- There are no per-person quotas or usage counters. Server tools also have limits per IP address, only to stop abuse (§9).

---

## 2. Tool-by-tool engine decisions

**Legend:** 🖥️ browser (Web Worker) · ☁️ server (Go worker / container) · Release from the PRD (MVP / V1 / V2).
All licences must be re-checked by the licence CI job (§3.3) whenever versions change.

### 2.1 Shared browser engines (used by many tools)

| Engine | Use | Licence |
|---|---|---|
| **pdf-lib** | Create/modify PDFs: merge, split, reorder, rotate, draw text/images, forms, metadata | MIT |
| **PDF.js** (`pdfjs-dist`) | Render pages (thumbnails, PDF → image), text extraction, open encrypted PDFs | Apache-2.0 |
| **qpdf** compiled to WASM (`@neslinesli93/qpdf-wasm`, ISC) | AES-256 encrypt/decrypt, structural repair, object-stream compression, linearise | Apache-2.0 |
| **@pdf-lib/fontkit** | Embed fonts in pdf-lib | MIT |
| **harfbuzzjs** | Shape Indic scripts (Devanagari etc.) before drawing text into PDFs. pdf-lib alone doesn't shape complex scripts | MIT ("Old MIT") |
| **Noto Sans / Noto Sans Devanagari** and other Indic Noto fonts | Fonts embedded in generated PDFs | SIL OFL 1.1 |
| **jSquash** codecs (MozJPEG, WebP, AVIF, OxiPNG) | Image encode/decode in WASM | Apache-2.0 (codecs: BSD/IJG-style) |
| **UPNG.js** | Lossy PNG (palette quantisation) without libimagequant | MIT |
| **pica** | High-quality resize (Lanczos) | MIT |
| **fflate** | ZIP results in the browser (streaming) | MIT |
| **Comlink** | Worker RPC | Apache-2.0 |
| **onnxruntime-web** | ML inference (WebGPU → WASM fallback) | MIT |
| **MediaPipe Tasks Vision** | Face detection (exam-photo framing, blur faces) | Apache-2.0 |
| **OpenCV.js** (custom slim build) | Document edge detection, perspective warp | Apache-2.0 |
| **jscanify** | Scanner helper on top of OpenCV.js | MIT |
| **tesseract.js** + **tessdata_fast** | OCR (eng, hin, ben, tam, tel, mar, guj, kan, mal, pan, urd) | Apache-2.0 |
| **Konva** (react-konva) | Canvas editing layers: annotate, sign placement, crop boxes, collage | MIT |
| **signature_pad** | Draw signatures | MIT |
| **jsdiff** | Text diff for Compare PDF | BSD-3-Clause |

### 2.2 Shared server engines

| Engine | Use | Licence | Notes |
|---|---|---|---|
| **pdfcpu** (Go library) | Server-side merge/split/encrypt/validate, fallback for big files | Apache-2.0 | Native Go, no CGO |
| **qpdf** CLI | Repair / decrypt fallback | Apache-2.0 | |
| **LibreOffice** headless | Office → PDF, PDF → Word | MPL-2.0 | In a sandbox of our own (§8.2), not Gotenberg |
| **Tesseract** with **Poppler** | OCR in English and Hindi | Apache-2.0; Poppler GPL-2.0, run as a separate program | In a sandbox (§8.2) |
| **Chromium** headless | HTML → PDF | BSD-3 | In the `office` sandbox, with no network. Not Gotenberg |
| **libvips** via **govips** | Server image ops (fallbacks, thumbnails) | libvips LGPL-2.1 (dynamically linked), govips MIT | Dynamic linking keeps us LGPL-compliant |
| **onnxruntime** + **onnxruntime_go** | Server inference (inpainting) | MIT / MIT | |
| **excelize** | Write XLSX (tables → Excel) | BSD-3-Clause | |
| **Docling** (Python service) | PDF layout/table structure → Markdown/Excel | MIT | Check bundled model licences at integration time |
| **PaddleOCR** (Python service) | High-accuracy OCR, multilingual, tables (PP-Structure) | Apache-2.0 | V2 |
| **Real-ESRGAN** | Upscale, in the browser (`web/models/README.md`) | BSD-3-Clause | Use official weights only; many community upscale models are non-commercial |
| **LaMa** | Inpainting / object removal | Apache-2.0 | V2 |
| **Calibre** `ebook-convert` | EPUB → PDF | GPL-3.0 | Runs as a separate server process, never distributed, so GPL obligations aren't triggered. Get a quick legal sign-off |

### 2.3 PDF tools

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Merge PDF | MVP | 🖥️ | Own copier on top of pdf-lib's objects in a Web Worker, so links, bookmarks and forms survive (`copyPages` breaks them) | pdf-lib (MIT), PDF.js thumbnails (Apache-2.0) |
| Split PDF | Built | 🖥️ | Every page, groups of pages, or ranges, in one PDF or several. Copies pages with the same copier as Merge, so links and forms survive. Fields, values and bookmarks of the pages left behind are dropped. Several files come in a ZIP that isn't packed further | pdf-lib, fflate (MIT) |
| Compress PDF | Built | 🖥️ | Finds how large each picture is shown, scales it to 200, 150 or 100 dpi, and writes it as JPEG with the browser's own encoder. Then drops unused objects and packs the rest into object streams. Left alone: CMYK, 1-bit, JPEG 2000 and indexed pictures, and masks. MozJPEG or qpdf.wasm could save a little more, but add a download | pdf-lib (MIT) |
| Compress PDF to target size | Built | 🖥️ | Binary search over 10 levels of dpi and quality, 4 passes at most. The lowest is 72 dpi, where a scan can still be read. If that is too large, the person gets the smallest result and a note. 1 KB counts as 1000 bytes, so the result passes on forms that count either way | pdf-lib (MIT) |
| Organize pages | Built | 🖥️ | PDF.js draws small pictures of the pages in view, dnd-kit moves them, pdf-lib copies them into a new file. Also turns, copies and deletes pages, and adds blank ones | pdf-lib, PDF.js, dnd-kit (MIT) |
| Rotate PDF | MVP | 🖥️ | `page.setRotation` | pdf-lib |
| Remove / extract pages | MVP | 🖥️ | Copy selected pages | pdf-lib |
| Protect PDF | Built | 🖥️ | AES-256 in a worker, after scripts are taken out. pdf-lib has no encryption | `@neslinesli93/qpdf-wasm` (ISC) with qpdf (Apache-2.0) |
| Unlock PDF | MVP | 🖥️ | Decrypt with the user's password | qpdf.wasm |
| Add page numbers | V1 | 🖥️ | Draw text. Indic numerals/text shaped with harfbuzzjs | pdf-lib, fontkit, harfbuzzjs (MIT), Noto (OFL) |
| Add watermark | V1 | 🖥️ | Text/image, opacity, rotation, tiling | pdf-lib, harfbuzzjs |
| Crop PDF | V1 | 🖥️ | Set CropBox/MediaBox; visual crop UI | pdf-lib, PDF.js, Konva (MIT) |
| Sign PDF (visual self-sign) | Built | 🖥️ | Draw, type or upload a signature, and place it with initials, name, date and ticks. Drawings go in as lines, the others as PNG. **Not** a cryptographic signature, and the page says so. Signatures aren’t kept, because we save nothing on the device | pdf-lib, PDF.js, Caveat font (OFL-1.1) |
| Fill PDF forms | V1 | 🖥️ | AcroForm fields (XFA is not supported: show a message) | pdf-lib |
| Flatten PDF | V1 | 🖥️ | `form.flatten()`. Annotations: render the page to an image and replace it as a fallback | pdf-lib, PDF.js |
| Annotate / basic edit | Built | 🖥️ | HTML and SVG over a page drawn by PDF.js, written on top of the page with pdf-lib: text, highlights, drawings, shapes, pictures. Text goes in as Helvetica, and as a sharp picture if that font can’t write it, such as Hindi. Existing text can’t be changed | PDF.js, pdf-lib |
| Redact PDF | V2 | 🖥️ | **Safe rasterising redaction**: render affected pages at 300 DPI, paint boxes, replace the page with the image, optionally OCR the rest back as an invisible text layer. Strip metadata, annotations, JS and attachments. (True object-level redaction needs a commercial SDK.) | PDF.js, pdf-lib, tesseract.js |
| Compare PDFs | V2 | 🖥️ | Extract text per page → diff → highlight overlay | PDF.js, jsdiff (BSD-3) |
| Repair PDF | V2 | 🖥️ → ☁️ fallback | qpdf.wasm reconstruct; if it fails, offer server qpdf / pdfcpu | qpdf (Apache-2.0), pdfcpu (Apache-2.0) |
| PDF/A | V2 | ☁️ | **Licence decision needed.** Ghostscript (the usual tool) is AGPL. Options: (a) buy an Artifex commercial Ghostscript licence; (b) a commercial PDF SDK; (c) for Office sources only, LibreOffice's PDF/A export. Validate output with **veraPDF** (dual GPLv3+/MPLv2+; use under MPL) | TBD |
| Edit PDF text | V2 | ☁️ / 🖥️ | **Licence decision needed.** No good permissive engine exists for true text reflow. Options: commercial SDK (e.g. Apryse, Nutrient), or a local "whiteout + retype" editor (cheap; good enough for forms) | TBD; local version: PDF.js + pdf-lib |
| Workflows | V2 | 🖥️ | Pipeline runner in one worker: each step's output buffer feeds the next; steps are tool-registry entries | Own code |

### 2.4 Image tools

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Compress image | Built | 🖥️ | Browser's own JPG and WebP encoder at three qualities. PNG gets 256 or 64 colors, and keeps its transparency. Gives back the original if it was smaller | Canvas, UPNG.js (MIT) |
| Compress to target KB | Built | 🖥️ | Part of Compress image. Binary search on quality, then fewer pixels if needed. 1 KB counts as 1000 bytes. The lower limit of some exam forms isn't built yet | Canvas, UPNG.js (MIT) |
| Resize image | Built | 🖥️ | px and %, one picture or 20. cm, mm, inch and DPI aren't built yet | Canvas |
| Crop image | Built | 🖥️ | Free, or five fixed shapes. Passport presets aren’t built yet | OffscreenCanvas |
| **Exam photo & signature maker** | MVP | 🖥️ | Presets (JSON, §7) → face-centred auto-crop → resize → name/date-on-photo (canvas text, which shapes Hindi natively) → photo+signature joiner → compress into the KB range. Signature mode: threshold/clean background | MediaPipe face detector (Apache-2.0), pica, jSquash, own code |
| Rotate / flip | Built | 🖥️ | Quarter turns and mirror image. All image tools follow the camera's note about which way is up, and leave the camera data out | OffscreenCanvas |
| Passport photo sheet | V1 | 🖥️ | Tile on A4/4×6 with cut marks → JPG or PDF | Canvas, pdf-lib |
| Watermark image | Built | 🖥️ | Text in a corner, the middle or all over, in the device's font, which has Indian scripts. A logo isn't built yet | Canvas |
| Basic photo editor | Built | 🖥️ | Crop, turn, resize, seven filters, and brightness, contrast, color and warmth, as one color matrix. Sharpening and text aren’t built yet | OffscreenCanvas |
| Remove background | Built | 🖥️ | A segmentation model in a worker, one thread, then edges that follow the picture. U²-Net (44 MB) for the best edges, its small version (5 MB) for slow connections. Don’t use `@imgly/background-removal` (AGPL) or BRIA RMBG models (non-commercial licence) | onnxruntime-web (MIT), models in `web/models/README.md` (Apache-2.0) |
| Blur faces / regions | V1 | 🖥️ | Detect faces → Gaussian/pixelate | MediaPipe (Apache-2.0) |
| Upscale image | Built | 🖥️ | 2× up to 4 megapixels, 4× up to 1. In overlapping tiles, in a few workers | onnxruntime-web (MIT), Real-ESRGAN (BSD-3) |
| Collage / meme maker | V2 | 🖥️ | Templates on Konva | Konva |
| Remove object / cleanup | V2 | ☁️ | Mask drawn in the browser → LaMa inpainting | LaMa (Apache-2.0), onnxruntime |

### 2.5 Converters

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| JPG/PNG/WebP → PDF | Built | 🖥️ | Most JPGs go in unchanged, without their camera data. PNG keeps every pixel. WebP, print colors and JPGs that the camera saved on their side become a new JPG. A4 pages or pages as large as each picture. **HEIC isn't built:** see note below | pdf-lib |
| PDF → JPG/PNG | Built | 🖥️ | PDF.js draws each page at 96, 150 or 300 dpi, up to 16 megapixels, the most an iPhone can draw. Several come in a ZIP | PDF.js, fflate |
| HEIC → JPG or PNG | Built | 🖥️ | With the decoder of the device only, see the note below | Our own reader of the file, WebCodecs |
| Image format converter | MVP | 🖥️ | JPG ↔ PNG ↔ WebP ↔ AVIF | jSquash (AVIF via libaom, BSD-2) |
| Word → PDF | Built | ☁️ | LibreOffice headless in a sandbox (§8.2); Indic fonts installed in the image. DOCX and DOC | LibreOffice (MPL-2.0), Noto, Carlito, Liberation (OFL), Caladea (Apache-2.0) |
| Excel → PDF, PPT → PDF | Built | ☁️ | Same as Word → PDF. XLSX, XLS, PPTX and PPT | Same |
| PDF → Excel | V1 | ☁️ | Docling table extraction → excelize | Docling (MIT), excelize (BSD-3) |
| PDF → PowerPoint | V1 | 🖥️ | Image-based slides (one rendered page per slide), clearly labelled "not editable". Editable PPTX: commercial API later | PDF.js, PptxGenJS (MIT) |
| PDF → Word | Built, basic | ☁️ | LibreOffice's PDF import. Pages look close to the original, but every line is a text box, tables aren't real tables, scans stay pictures, and **Hindi and other Indian scripts come out scrambled**. The page says so. **A better way is undecided (ADR-1).** One option is Docling (structure → Markdown → DOCX via our Go writer) for text documents. Evaluate a pay-per-use commercial API for layout-faithful output, within a fixed monthly budget. Avoid `pdf2docx` (depends on PyMuPDF, which is AGPL) | Docling (MIT); commercial API TBD |
| HTML → PDF | Built | ☁️ | Chromium in the sandbox opens one saved HTML or MHTML file, with scripts off and no network, so it can’t load anything else. **Addresses (URL → PDF) aren’t built:** they need an SSRF guard (resolve DNS in Go, block private and link-local IPs) | Chromium (BSD-3) |
| PDF → text / Markdown | V1 | 🖥️ | PDF.js text items → heuristics for headings/lists; server Docling option for complex layouts | PDF.js; Docling (MIT) |
| TXT → PDF | V2 | 🖥️ | Paginate, shape with harfbuzzjs, embed Noto | pdf-lib, harfbuzzjs, fontkit |
| EPUB → PDF | V2 | ☁️ | `ebook-convert` in an isolated container | Calibre (GPL-3.0, server-only) |

> **HEIC note:** iPhone photos use HEVC, which has patents, and libheif is LGPL-3.0. So we ship no decoder. Safari opens HEIC by itself. In other browsers `web/lib/heic/` reads the file and gives its tiles to the decoder of the device (WebCodecs), which most computers and Android phones have. Where there is none, the tool says so and names another browser. **To support every device we need a decoder of our own, and a legal review on HEVC patents first (ADR-4).**

### 2.6 Scanner and OCR

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Scan to PDF (camera) | MVP | 🖥️ | `getUserMedia` → live edge detection → capture → perspective warp → B/W/enhance filters → multi-page → PDF | OpenCV.js (Apache-2.0), jscanify (MIT), pdf-lib |
| OCR → searchable PDF | Built | 🖥️ | PDF.js draws each page, tesseract.js reads it (English, Hindi) in a few workers, pdf-lib lays the words over the unchanged page. Pages that have text are left alone. The job API has the same tool with Tesseract itself, for very long scans, but the site doesn’t use it | tesseract.js, tessdata_fast (Apache-2.0), pdf-lib |
| Indian-language OCR | V1 | 🖥️ | Language data downloaded on demand from R2, cached by the service worker | Same |
| Image → text | Built | 🖥️ | As OCR PDF, for pictures and PDFs. Shows the words, to copy or to save | tesseract.js |
| ID card to one page | V1 | 🖥️ | Two captures → auto-crop → place on one A4 | OpenCV.js, pdf-lib |
| High-accuracy OCR + tables → Excel | V2 | ☁️ | PaddleOCR PP-OCR + PP-Structure → excelize | PaddleOCR (Apache-2.0), excelize (BSD-3) |

### 2.6.1 Can the server tools move to the browser?

Checked in December 2026. Every other live tool runs in the browser already.

| Tool on our server | Can it move? | Why |
|---|---|---|
| OCR PDF | **Done** | Reads a page in a few seconds. Each person downloads the engine and the language data once |
| HTML to PDF | No | A page can’t save another page as a PDF without the print window |
| Word, Excel and PowerPoint to PDF | Not well | LibreOffice exists as WASM, but it is far over our budget of 3 MB per engine, and needs more memory than many phones give a page. Smaller libraries lose the layout, which is the point of the tool |
| PDF to Word | Undecided | Same engine, so the same problem. A simple version that keeps only text and pictures could run in the browser. Part of ADR-1 |

### 2.7 AI tools

**No feature may need an LLM** (decided December 2026). That rules out summaries, chat, translation, question generation, smart renaming and invoice extraction. The AI category holds only Extract text, Remove background and Upscale image, which use the engines in this section.

### 2.8 Platform pieces

| Concern | Choice | Licence |
|---|---|---|
| Framework / UI | Next.js, React, Tailwind CSS, shadcn/ui (Radix UI) | MIT |
| i18n | Our own `lib/i18n` (English + Hindi). About 90 lines, so next-intl isn't needed yet | - |
| PWA / offline | Serwist (service worker for Next.js) | MIT |
| File input | react-dropzone | MIT |
| Client state / data | Zustand, TanStack Query, Zod | MIT |
| Monorepo | pnpm workspaces + Turborepo | MIT |
| Testing | Vitest, Playwright | MIT / Apache-2.0 |
| Go HTTP | Standard library | BSD-3 |
| Go DB | pgx, sqlc (codegen), goose (migrations) | MIT |
| Job queue, rate limits | go-redis, with Valkey as the server. Redis itself is no longer under a permissive licence. Tests use miniredis (MIT) | BSD-2 / BSD-3 |
| Object storage client | minio-go (S3 API → DO Spaces). Only the client: MinIO's server is AGPL | Apache-2.0 |
| Object storage on a developer's computer | SeaweedFS | Apache-2.0 |
| Web analytics | **Umami**, self-hosted, no cookies or visitor ID, set up in `analytics/` (avoid Plausible CE: AGPL) | MIT |
| Errors | Sentry SaaS (SDKs MIT) or GlitchTip self-hosted (MIT) | — |
| Metrics / logs | Grafana Cloud free tier or DO Monitoring (avoid self-hosting AGPL Grafana) | — |

---

## 3. Licence policy

### 3.1 Rules

1. **No AGPL**, browser or server, unless we buy a commercial licence.
2. **No GPL or "non-commercial" licences in anything shipped to the browser** (JS, WASM, ML models). Shipping code to the browser is distribution.
3. **GPL server-side tools are allowed only as separate processes** (e.g. Calibre). Never link them into our Go binary. Get legal sign-off.
4. **LGPL only via dynamic linking or a separately loaded module** (libvips, libheif). Ship licence notices and keep the modules replaceable.
5. **ML model weights have their own licences.** Check each model card. Many "free" models are research-only.
6. All third-party notices are generated into `/legal/open-source` on the site.

### 3.2 Banned / needs-a-licence list

| Library | Licence | Typical use | Our alternative |
|---|---|---|---|
| Ghostscript | AGPL-3.0 (commercial available) | PDF compression, PDF/A, rasterising | qpdf + pdf-lib + jSquash; PDF/A → commercial decision |
| MuPDF / mupdf.js / PyMuPDF | AGPL-3.0 (commercial available) | Rendering, editing, conversion | PDF.js, pdf-lib, qpdf |
| iText | AGPL-3.0 (commercial available) | PDF manipulation (Java/.NET) | pdfcpu, pdf-lib |
| pdf2docx | Depends on PyMuPDF (AGPL) | PDF → Word | Docling / commercial API |
| `@imgly/background-removal` | AGPL-3.0 | In-browser background removal | onnxruntime-web + BiRefNet/U²-Net |
| BRIA RMBG-1.4 / 2.0 | Non-commercial model licence | Background removal | BiRefNet (MIT), U²-Net (Apache-2.0) |
| libimagequant (pngquant core) | GPL-3.0 (commercial available) | Lossy PNG | UPNG.js |
| Plausible Community Edition | AGPL-3.0 | Analytics | Umami (MIT) |
| Grafana (self-hosted) | AGPL-3.0 | Dashboards | Grafana Cloud / DO Monitoring |

### 3.3 Enforcement

- CI job: `license-checker` (npm) + `go-licenses` (Go) with an allow-list: MIT, Apache-2.0, BSD-2/3, ISC, MPL-2.0, OFL-1.1, Zlib, 0BSD. Anything else fails the build until reviewed.
- Model/WASM artefacts in `packages/wasm/MANIFEST.json`: name, version, source URL, licence, checksum.

---

## 4. Frontend architecture

### 4.1 Rendering

- **Tool pages, hubs, exam preset pages, blog, legal:** statically generated for `en` and `hi`. Fast first paint, best SEO.
- **Saved presets:** kept in the browser (`localStorage`), never sent to us.
- **Engines:** never in the initial bundle. Each tool's client component `import()`s its worker on first interaction or idle; the worker fetches WASM/models from `assets.<domain>` (R2 + CDN) with `Cache-Control: public, max-age=31536000, immutable` and versioned paths.

### 4.1.1 Search engines and languages

- **Two root layouts:** `app/(en)` and `app/(hi)/hi`, so that `<html lang>` is right in the HTML itself. Only the Hindi one loads the translations and the Devanagari font.
- **Hindi pages** exist for live tools only, at `/hi/<slug>`. Home, the tools list and the guides are in English so far. A test fails if a live tool has no Hindi page.
- **Public address:** `NEXT_PUBLIC_SITE_URL`, set when the site is built. It goes into canonical links, `hreflang`, the sitemap and preview pictures. Without it, `robots.txt` keeps search engines out, so test copies never show up in search.
- **Structured data on a tool page:** WebApplication, HowTo, FAQPage and BreadcrumbList. Google [stopped showing HowTo results](https://developers.google.com/search/blog/2023/08/howto-faq-changes) in 2023 and FAQ results in 2026, so don't expect them to change how a result looks there.
- **Preview pictures** are made ahead with `npm run og-images`. The picture maker in Next.js can't join Hindi letters.

### 4.2 The tool contract

Every tool implements one interface, so the UI shell (Dropzone → Options → Progress → Result) is shared:

```ts
// packages/tool-registry/src/types.ts
export interface ToolDefinition<O> {
  slug: string;                       // "compress-pdf"
  category: "pdf" | "image" | "convert" | "scan-ocr" | "ai";
  processing: "local" | "server" | "hybrid";
  release: "mvp" | "v1" | "v2";
  accepts: string[];                  // MIME types
  maxFiles?: number;                  // only to go lower than the site limit, such as 1
  optionsSchema: z.ZodType<O>;
  defaultOptions: O;
}

// apps/web/features/<tool>/engine.worker.ts (runs in a Web Worker)
export interface ToolEngine<O> {
  run(input: File[], options: O, onProgress: (p: Progress) => void,
      signal: AbortSignal): Promise<ToolResult>;  // ToolResult = { files: Blob[]; stats }
}
```

### 4.3 Cross-origin isolation (needed for fast WASM)

Multi-threaded WASM (tesseract.js, onnxruntime-web, qpdf with threads) needs `SharedArrayBuffer`, which requires:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless   (or require-corp)
```

- Set these **on tool routes only** (`next.config` headers). The asset CDN sends `Cross-Origin-Resource-Policy: cross-origin` and CORS headers.
- Third-party scripts (ads, analytics) on isolated pages must be CORP/COEP-compatible, otherwise they're blocked. **Ads therefore render only on non-isolated pages (home, hubs, blog) or below the fold via a compatible provider.** Engines detect `crossOriginIsolated === false` and fall back to single-threaded mode.

### 4.4 Memory safety on phones

- Read `navigator.deviceMemory` (Chrome) and file sizes before starting; warn or offer the server option above a threshold.
- Process page by page (render → encode → release). Revoke object URLs. Use transferable `ArrayBuffer`s between the UI and workers (zero copy).
- Stream ZIP output (fflate) instead of holding all results twice.

### 4.5 Privacy guarantees (testable)

- Strict CSP: `connect-src` limited to `self`, the API and the asset CDN.
- A Playwright test suite runs every 🖥️ tool and **fails if any request other than static asset GETs happens during processing**.
- No file names, content or personal data in analytics events. `lib/analytics.ts` takes only a tool and numbers, and sends every event with the same made-up IP address and browser. `lib/cookie-free.test.ts` guards the promise of no cookie banner.

---

## 5. Folder structure

```
pdf-image-workbench/
├── apps/
│   └── web/                              # Next.js (App Router)
│       ├── app/
│       │   ├── [locale]/
│       │   │   ├── (marketing)/
│       │   │   │   ├── page.tsx                  # Home
│       │   │   │   ├── how-it-works/page.tsx
│       │   │   │   ├── about/ contact/ help/ status/
│       │   │   │   └── legal/[doc]/page.tsx      # privacy, terms, cookies, grievance, open-source
│       │   │   ├── tools/
│       │   │   │   ├── page.tsx                  # All tools
│       │   │   │   └── [category]/page.tsx       # pdf, image, convert, scan-ocr, ai
│       │   │   ├── [tool]/page.tsx               # One page per tool slug (SSG)
│       │   │   ├── exam-photo/
│       │   │   │   ├── page.tsx
│       │   │   │   └── [exam]/page.tsx
│       │   │   └── blog/ [slug]/ category/[cat]/
│       │   ├── offline/page.tsx
│       │   ├── sitemap.ts  robots.ts
│       │   └── sw.ts                             # Serwist service worker
│       ├── components/
│       │   ├── ui/                               # shadcn/ui generated components
│       │   ├── tool-shell/                       # Dropzone, OptionsPanel, ProgressCard, ResultCard, NextToolChips
│       │   └── layout/                           # Header, Footer, LanguageSwitch, PrivacyBadge
│       ├── features/                             # One folder per tool
│       │   └── compress-pdf/
│       │       ├── options.tsx                   # Options UI (Zod schema from the registry)
│       │       ├── engine.worker.ts              # ToolEngine implementation
│       │       └── content.{en,hi}.mdx           # How-to + FAQ for the page
│       ├── lib/ (api-client, analytics, device, i18n)
│       ├── messages/ en.json  hi.json
│       └── next.config.ts                        # COOP/COEP on tool routes, CSP
├── packages/
│   ├── tool-registry/                    # tools.ts → also emits tools.json for Go
│   ├── engines/                          # Typed wrappers: pdf/, image/, ocr/, ml/, scan/ (unit-tested)
│   ├── exam-presets/                     # presets/*.json + JSON Schema + "last verified" metadata
│   ├── wasm/                             # Build scripts/Dockerfiles for qpdf.wasm, OpenCV slim; MANIFEST.json
│   ├── models/                           # Model export/quantise scripts (ONNX); MANIFEST.json
│   └── config/                           # tsconfig, eslint, tailwind preset
├── services/
│   ├── api/                              # Go module
│   │   ├── cmd/
│   │   │   ├── api/main.go               # HTTP API
│   │   │   └── worker/main.go            # job workers + file sweep
│   │   ├── internal/
│   │   │   ├── httpx/                    # router, middleware (rate limit, CORS, request IDs)
│   │   │   ├── limits/                   # the site limits (§1.2), checked again on the server
│   │   │   ├── jobs/                     # job lifecycle, presigned URLs, SSE progress
│   │   │   ├── processors/               # one per server tool: office2pdf, pdf2docx, ocr, upscale…
│   │   │   ├── storage/                  # S3 client, key scheme, deleter
│   │   │   └── config/
│   │   ├── db/
│   │   │   ├── migrations/               # goose
│   │   │   └── queries/                  # sqlc .sql files
│   │   └── sqlc.yaml
│   └── python-workers/                   # Docling + PaddleOCR behind a small HTTP API (internal only)
├── infra/
│   ├── docker/                           # Dockerfiles: api, worker, gotenberg (+ Indic fonts), python-workers
│   ├── compose/                          # docker-compose.prod.yml per droplet role
│   └── terraform/                        # DigitalOcean (droplets, LB, PG, Spaces, firewall), Cloudflare (DNS, R2)
├── tests/
│   ├── e2e/                              # Playwright (incl. "no network during local processing")
│   └── fixtures/golden/                  # PDFs/images: encrypted, broken, scanned, Devanagari, huge
├── docs/ PRD.md  ARCHITECTURE.md  ADR/
└── .github/workflows/                    # ci.yml (lint, test, licences), deploy-web.yml, deploy-api.yml
```

---

## 6. API

Base: `https://api.<domain>/v1`. JSON over HTTPS. There is no login, and no cookie that identifies a visitor. Creating a job returns a random secret token, and later calls for it must send that token as `Authorization: Bearer`. Errors use RFC 9457 problem JSON.

**MVP note:** MVP has no server tools, so only the endpoints marked **MVP** need to exist at launch.

### 6.1 Public / config

| Method | Path | Purpose | Release |
|---|---|---|---|
| GET | `/healthz`, `/readyz` | Health checks | MVP |
| GET | `/config/tools` | Tool registry + usage limits (also bundled statically) | MVP |
| GET | `/config/exam-presets` | Versioned exam presets (also bundled statically) | MVP |
| POST | `/exam-presets/{id}/reports` | "This spec is wrong" report | MVP |
| POST | `/feedback` | Feedback form / contact | MVP |

### 6.2 Server jobs (☁️ tools)

| Method | Path | Purpose | Release |
|---|---|---|---|
| GET | `/admin/status` | Counts for the owner's status page (§11.1). Needs `ADMIN_KEY`, and doesn't exist without it | Built |
| POST | `/jobs` | JSON with `tool`, `options`, `files` (the size of each) and `botToken` → every limit and the bot check, before anything is uploaded → `201 {id, token, tool, status, progress, expiresAt}` | Built |
| POST | `/jobs/{id}/files` | A form with the `files`, started within 1 minute → type checks → stores the files, queues the job → `202` | Built |
| GET | `/jobs/{id}` | Status (`reserved`, `uploading`, `queued`, `running`, `done`, `failed`), progress %, `error {code, file, message}` | Built |
| GET | `/jobs/{id}/download` | `{url, fileName, expiresAt}`: a signed URL, valid 15 min or until the file is deleted. 409 until the job is done | Built |
| GET | `/jobs/{id}/events` | Server-sent events for progress | V1 |
| DELETE | `/jobs/{id}` | Stops the job and deletes its files. The site calls it when the person cancels or closes the page | Built |

- The paths have no `/v1` yet. `api/README.md` has examples and the error codes.
- A wrong token, an unknown job and an expired job all answer 404, so nobody can find out which jobs exist.
- Server tools: `word-to-pdf`, `excel-to-pdf`, `powerpoint-to-pdf`, `pdf-to-word`, `html-to-pdf`, `ocr-pdf`, and `merge-pdf` to try the service with. The website merges in the browser, so `merge-pdf` is off unless `SERVER_MERGE_PDF=true`, and production needs no `go` worker.

---

## 7. Database (PostgreSQL 16)

Timestamps are `timestamptz`. IDs are UUIDv7 (time-ordered). **No file names, file contents or visitor identities are stored.**

Server jobs aren't here. They live in Redis until they expire (§8.2).

```sql
-- Exam presets (source of truth; exported to static JSON at build) -----------
CREATE TABLE exam_presets (
  id           text PRIMARY KEY,                     -- ssc-chsl-photo
  exam         text NOT NULL,
  doc_type     text NOT NULL,                        -- photo | signature | thumb | left_thumb
  width_px     int, height_px int,
  min_kb       int, max_kb int,
  dpi          int,
  format       text NOT NULL DEFAULT 'jpg',
  extras       jsonb NOT NULL DEFAULT '{}',          -- name/date strip, background, joiner rules
  source_url   text NOT NULL,
  verified_at  date NOT NULL,
  version      int  NOT NULL DEFAULT 1
);

CREATE TABLE preset_reports (
  id          uuid PRIMARY KEY,
  preset_id   text NOT NULL REFERENCES exam_presets(id),
  message     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);

-- Ops -----------------------------------------------------------------------------
CREATE TABLE feedback (
  id uuid PRIMARY KEY, tool_slug text, rating smallint, message text,
  locale text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_log (
  id uuid PRIMARY KEY, action text NOT NULL,                     -- admin actions, such as preset_update
  meta jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
```

**Retention:** audit logs are kept 1 year.

---

## 8. File storage and auto-delete

### 8.1 Local tools (🖥️)

Nothing is stored server-side. In the browser: a worker reads one file at a time into memory and writes the result in pieces, as Blobs. Object URLs are revoked after download or "Start over".

The next tool gets the finished file from memory, so nothing is uploaded or added again. A result over 20 MB moves to IndexedDB on the person's device, so it doesn't fill the memory. It is deleted on "Start over" or when the tab closes. If the browser is stopped before that, the next visit to any tool deletes it. See `web/lib/disk-files.ts`.

### 8.2 Server jobs (☁️)

**Buckets (DigitalOcean Spaces, BLR1, private, server-side encryption, versioning OFF, no backups):**

| Bucket | Contents | Retention |
|---|---|---|
| `jobs-blr1` | Job inputs and outputs | **≤ 1 hour** (signature-related: 15 min) |

**Key scheme:** `jobs/{created, Unix seconds}-{jobId}/{in|out}/{n}` with random IDs and no file names. The time in the key lets the sweep find old files without asking Redis.

**Job state:** one Redis hash per job, which Redis deletes 1 hour after the job was made. It holds the tool, options, status and a hash of the token.

**Lifecycle of one job:**

```
1. POST /jobs → limits per address and range → size, count, queue → bot check → a place is reserved
   POST /jobs/{id}/files → checks and stores each file → job queued
2. A worker takes the job, and reports every second. If it is silent for 30 s, another worker
   takes over. A job starts 3 times at most.
3. Worker: download to local disk → virus scan → run the tool in its own process, without our
   keys, stopped after its time limit → upload output → DELETE inputs → delete local files
4. GET /jobs/{id}/download → signed URL (15 min, or less if the file goes sooner)
5. Deletion (whichever comes first):
   a. Refused or stopped upload           → deleted at once
   b. Sweep in every worker, each minute: delete anything whose key is 1 h old or more.
      So a file is gone 1 h after the upload started, plus up to a minute.
   c. Bucket lifecycle rule: expire everything under jobs/ after 1 day. Set it on the bucket.
      (backstop only, for when no worker runs; lifecycle rules run in whole days)
6. Alert (Sentry + uptime check) if any object older than 2 h is found (not built)
```

A tool error, a crash or a timeout ends the job, because it would only happen again. A problem with the storage or the scanner is tried again after a pause.

**Engines:** each has its own queue and workers, so long OCR jobs never hold up conversions: `go` (pdfcpu, in the worker's image), `office` (LibreOffice) and `ocr` (Tesseract, Poppler, qpdf).

**Sandbox:** LibreOffice, Tesseract and Poppler open files from strangers, so each runs in a container next to its worker with no network at all, a read-only root, a non-root user, no capabilities, and limits on memory, CPU, processes and file size. Worker and sandbox share one work directory and talk over a Unix socket in it. The sandbox has no keys, runs one job at a time, and kills every process after each job. So a bad file can't reach the internet, our storage or another person's file. The worker never follows links out of that directory.

- To handle more jobs, add worker and sandbox pairs, each with a work directory of its own. Never share one between pairs.
- Time limits: 2 min for `go` and `office`, 45 min for `ocr`. The queue takes 200 `office` jobs and 20 `ocr` jobs at most, because files are deleted after an hour. All queues together take 500 (`MAX_QUEUE`).
- Measured on a developer machine with 2 CPUs: 60 full pages in English and Hindi take 40 s.
- Not built: a custom seccomp profile (Docker's default applies), and a stronger sandbox such as gVisor.

### 8.3 The converter: one connection, no queue

The live site uses `cmd/direct` in place of the API, queue, workers and storage. It is one container with LibreOffice and Chromium, and runs beside the site as a second Vercel service at `/convert` (see `vercel.json`). So it costs nothing on the free plan.

- **One WebSocket for each job:** sizes and options → files → progress → result. Vercel limits a normal upload to 4.5 MB, but not a WebSocket. When it closes, both files are deleted.
- **One job at a time** in each container, up to 6 visitors waiting, 2 minutes for a job, 20 jobs in 10 minutes from one address. The count is in memory, so each container counts for itself.
- **Sandbox:** the tool runs in a process of its own, with new user, network, process and IPC namespaces. So it has no network, and none of our environment. This is weaker than the containers in §8.2, because it shares a file system with the converter. The converter has no keys that a bad file could steal.
- **Not there:** virus scan, Turnstile, the owner's status page, and tools that take longer than 5 minutes.
- **Free plan limits:** 4 hours of processor time and 100 GB of traffic a month. After that Vercel stops the whole site until the next month. A conversion takes about 1 to 5 seconds. Move to the job service when there are more visitors.

`NEXT_PUBLIC_CONVERTER_URL` in the web build chooses the converter. Without it, the site uses the job API.

**Logs:** never log storage keys together with IP addresses, and never log file names or content.

---

## 9. Security essentials

- Cloudflare WAF and rate limits in front of the API. The API has its own limits, in §9.4.
- Job tokens: random 256-bit values, stored hashed, useless once the job expires (1 h).
- Secrets in the DO/GitHub secret stores; least-privilege Spaces keys (object read/write/delete on `jobs/` only).
- Dependency and licence scanning in CI; container image scanning (Trivy, Apache-2.0).
- HTML → PDF: no network and no scripts (§2.5).
- ClamAV scan for server uploads (GPL-2.0, runs as a separate daemon; server-side only). It is on when `CLAMD_ADDR` is set. A file that can't be scanned isn't processed.

### 9.1 Security headers

`web/lib/security-headers.ts` makes the headers of every page. The Content-Security-Policy only allows our site, the API, the storage, and Cloudflare, the CDN and Umami when they are set. So the browser itself refuses to send a file anywhere else, and other sites can't show our pages in a frame. The browser tests fail when a page needs an address that the policy refuses.

- `STORAGE_URL` must be set in the build when the API isn't local. The build stops without it.
- Scripts written into a page are allowed (`'unsafe-inline'`), because Next.js puts them in its static pages. A nonce would need every page to be made again for each visitor. We never put a visitor's text into a page as HTML.
- HSTS is on for a year, for the site's own host only. Don't add `includeSubDomains` until every subdomain has HTTPS.
- If a tool needs the camera, allow it in `Permissions-Policy`.

### 9.2 What a bad file can do

- **Names:** the server never reads the name of an upload. Files in the storage and on the disk have random ids and numbers.
- **Scripts in PDFs:** the files we make have no scripts, no links that start a program, and nothing that runs when they open. Merge, Split and Compress keep the scripts of fillable forms, which add up totals. If Compress can't make a file smaller, it gives back the person's own file as it was. OCR takes all scripts out.
- **SVG:** no tool takes it. The picture preview refuses it, with every type whose size we can't read first.
- **Office files:** LibreOffice runs with macros off and without loading linked files, in a sandbox without a network.
- **A tool that a file took over:** it runs without our keys, can't write a file over 1 GB (3 GB for the `go` engine), leaves no memory dump, and can't put its own text into our log or answers. Its result must be a plain file.

### 9.3 A public service won't start with unsafe settings

When `ALLOWED_ORIGINS` has a website that isn't on localhost, the API refuses to start with a website without HTTPS, with a local key from `docker-compose.yml`, with one of Cloudflare's test keys, or without a Turnstile key. `BOT_CHECK=off` allows the last one. No service starts with a bucket that keeps old versions of deleted files.

### 9.4 Abuse protection

Only for tools on our server, and the same for everyone. Tools in the browser cost us nothing, so they only have the limits in §1.2.

| Protection | Default | Setting |
|---|---|---|
| New jobs per IP address (IPv6 by /64) | 60 in 10 min | `RATE_LIMIT_JOBS` |
| New jobs per IP range (IPv4 /24, IPv6 /48) | 300 in 10 min | `RATE_LIMIT_RANGE` |
| Unfinished jobs per IP address, from the upload until they are done | 3 | `MAX_RUNNING_JOBS` |
| The same per IP range, so nobody with many addresses fills the queue | 15 | `MAX_RUNNING_JOBS_RANGE` |
| Waiting jobs in all queues together, checked again when the upload starts | 500 | `MAX_QUEUE` |
| Uploads at the same time, per API server | 20 | `MAX_UPLOADS` |
| Time for an upload | 1 min, plus 1 s for each 16 KB, 15 min at most | `UPLOAD_TIMEOUT` |
| Bot check: Cloudflare Turnstile, invisible | Off without keys | `TURNSTILE_SECRET_KEY` |

- **Before the upload:** the page first sends only the tool, the options and the size of each file. Everything in the table, and the file limits, is checked then.
- **Turnstile:** its script comes from Cloudflare, which allows no other address. This is the one script we don't host. It loads when an upload to our server starts, never for a tool in the browser, and it gets no file or file name. We send Cloudflare only its token to check, not the visitor's address, but Cloudflare sees that address when the browser loads the script. The note on each server tool says so, and the privacy policy must too. If Cloudflare can't be reached, uploads stop. The API also checks which website a token comes from.
- **ZIP bombs:** an Office file may unpack to 600 MB and 20,000 parts. It is unpacked once to count, because the sizes in a ZIP can lie. PDF streams that hold objects are limited by pdfcpu.
- **Huge pictures:** the size is read from the picture's header, before anything opens it. Not read: JPEG 2000 and JBIG2 inside a PDF (the size that the PDF gives still counts), EMF, WMF, and pictures in Office files from before 2007. For those, the sandbox's limits on memory and time have to do.
- **Results:** a result may be 200 MB more than twice its files, and a program may print 64 MB of text. More stops the job.
- **Thousands of pages:** pages are counted one by one, because the total in a PDF can lie.
- **What we keep:** Redis has the address with a count until its window ends (10 min at most), and with the random ids of its jobs until an hour after the last one was made. It is never in a log or in the job itself.
- Many people on an Indian mobile network can share one IPv4 address, and so these limits. Watch how often `too_many_jobs` comes, and raise `MAX_RUNNING_JOBS` if it stops real visitors.
- Set `TRUSTED_PROXIES` in production, or all visitors behind the load balancer share one address.
- **What is left:** someone with addresses in many ranges can still fill a queue, most easily the one for OCR with its 20 places. Turnstile and Cloudflare's own rate limits are what stop that.

---

## 10. Hosting plan

### 10.1 Topology by phase

| Component | MVP (month 0–3) | V1 (month 4–6) | V2 (month 7–12) |
|---|---|---|---|
| Web (Next.js) | Vercel Pro (functions region `bom1`) | Same | Same (consider OpenNext on Cloudflare if bandwidth costs grow) |
| Static engines/models | Cloudflare R2 + CDN (`assets.<domain>`) | Same | Same |
| DNS / WAF | Cloudflare | Same | Cloudflare Pro if needed |
| Go API | 1 small droplet (config, feedback, preset reports) | 2 droplets behind a DO load balancer | 3+ or move to DO Kubernetes |
| Go workers | — | 1 droplet (pdfcpu, qpdf, vips, onnx fallback, janitor) | 2+ |
| Office and OCR workers, each with its sandbox | — | 2 CPU-optimised droplets | Autoscaled pool |
| Python workers (Docling/PaddleOCR) | — | 1 droplet (Docling) | +PaddleOCR; GPU on demand for upscale/inpaint |
| PostgreSQL | DO Managed, smallest plan | Larger plan + standby | Larger + read replica |
| Object storage | — | DO Spaces BLR1 | Same |
| Analytics | Umami on a small droplet | Same | Same |
| Errors / uptime | Sentry free, uptime monitor free | Sentry team plan | Same |

**Deploys:** GitHub Actions. Web → Vercel (preview per PR). API/workers → images pushed to GHCR → droplets pull via `docker compose` (Terraform-managed infra). Zero-downtime via LB health checks.

### 10.2 Monthly cost estimate

Rough estimates in USD (₹ at ~₹88/$). They are based on published starting prices and **must be checked in each provider's calculator before committing**. Usage-based items (a PDF→Office API, a GPU) scale with traffic, so each needs a fixed monthly budget. When it is spent, the tool is paused for everyone.

| Item | MVP | V1 (~0.5–1M MAU) | V2 (1M+ MAU) |
|---|---|---|---|
| Vercel Pro (1 seat; 1 TB transfer included) | $20 | $20–60 | $40–150 |
| Cloudflare (DNS, CDN) + R2 (engines/models; free egress) | $0–5 | $5 | $5–25 |
| Go API droplets (+ load balancer from V1) | $6 | ~$60 | ~$150 |
| Worker droplets (Go + office and OCR ×2 + Python) | — | ~$200–260 | ~$400–700 |
| GPU on demand (upscale/inpaint) | — | — | ~$100–300 |
| Managed PostgreSQL | $15 | ~$30–60 | ~$120–200 |
| Spaces (object storage + transfer) | — | $5–10 | $10–30 |
| Umami droplet | $6 | $6 | $12 |
| Sentry / uptime / logs | $0 | $26 | $26–80 |
| PDF→Office commercial API (if chosen) | — | ~$0–100 | ~$100–300 |
| Domain, misc | ~$2 | ~$2 | ~$5 |
| **Total / month** | **≈ $50–55 (≈ ₹4,500)** | **≈ $360–660 (≈ ₹32k–58k)** | **≈ $0.9k–2k (≈ ₹0.8–1.8 lakh)** |

**No income from visitors:** the site is free, so these costs aren't covered by users. How they are funded is an open question in PRD §10. The MVP total is small because its tools all run in the browser. Agree a budget before adding server or AI tools.

**Cost levers:** keep tools local (the biggest lever); serve engines from R2, not Vercel; queue server jobs at peak instead of scaling.

### 10.3 Caching and the CDN

| Files | `Cache-Control` | Set by |
|---|---|---|
| `/_next/static/*`: our scripts, styles, fonts | 1 year, `immutable` | Next.js. Names change with the contents |
| `/pdfjs/<version>/*`: PDF.js, its WASM decoders and fonts | 1 year, `immutable` | `web/next.config.ts` |
| `/og/*`, `/samples/*` | 1 day, then up to a week while a new copy loads | `web/next.config.ts` |
| A file that doesn't exist | Not kept, so a CDN never remembers a 404 during a deploy | Next.js |

Vercel's own CDN follows these headers without any setup. To take the large files off its bandwidth bill, put Cloudflare in front of them:

1. Add `assets.<domain>` in Cloudflare with the proxy on, and with the website as its origin. Cloudflare then gets each file from the site once. Nothing has to be uploaded.
2. Add a Cache Rule for that host and `/pdfjs/*`: **Eligible for cache**, and keep the origin's cache time. Without it, Cloudflare goes by the file extension and can leave out `.wasm`, `.mjs` and `.bcmap`.
3. Block every other path on that host, so the pages don't exist twice.
4. Build the site with `NEXT_PUBLIC_ASSETS_URL=https://assets.<domain>`.
5. Check it: ask twice for `/pdfjs/<version>/wasm/openjpeg.wasm` with `curl -I`. The second answer must say `cf-cache-status: HIT`.

- Put new engines in a folder with their version in its name, add them to the first rule in `next.config.ts`, and load them from `NEXT_PUBLIC_ASSETS_URL` too.
- **Never set Next.js's `assetPrefix`.** Browsers don't start a Web Worker from another address, so the browser tools stop working. We tried it.
- Don't let a CDN keep the pages themselves, unless each deploy clears it. Next.js marks them to be kept for a year.

---

## 11. Observability and testing

- **Real-user monitoring:** Core Web Vitals by device class; per-tool success rate, duration and engine fallback rate (no file data).
- **Server:** request latency, queue depth, job duration per tool, object-age alert (> 2 h), LibreOffice crash rate.
- **Status page and alerts:** §11.1.
- **CI:** `.github/workflows/ci.yml` checks formatting, lint, types and tests of the site and the API on every push, and runs every tool in Chromium against the real engines.
- **Browser tests:** `web/e2e` puts the files in `test-files/` (normal, large, corrupted, with a password, scanned) through each live tool, and opens the result. Not covered yet: Safari's engine (WebKit) and phones.
- **Performance budgets in CI:** initial JS ≤ 200 KB gzip per tool page; Lighthouse CI for LCP/CLS on a throttled mobile profile.
- **Privacy test:** the browser tests fail if a browser tool sends anything (§4.5).

### 11.1 Status page and alerts

`/admin` on the website is for the owner. It shows jobs per day for up to 30 days, the queues, the storage used, and AI spend this month.

- **One key, no login.** The API compares `ADMIN_KEY` with the `Authorization` header, and allows 20 tries a minute from one address. Without the setting, the endpoint answers 404. The browser keeps the key only in memory, so you type it again on each visit. It is never in an address or a log.
- **Numbers only.** Counts per day and tool. No jobs, files or visitors.
- **Alerts** go to one Telegram chat, when a day reaches `ALERT_JOBS_PER_DAY` or a month reaches `ALERT_AI_SPEND_INR`. The API checks every minute, sends one message a day (one a month for AI), and tries again if it couldn't send. An alert stops nothing: `MAX_QUEUE` and the limits in §9.4 do that.
- **Days start at midnight in India.**
- **The counts live in Redis, which keeps nothing on disk** (§8.2). After a restart they begin again at 0, and the page says since when it counts. We don't turn on saving, because the same Redis holds visitors' addresses for the rate limits.
- **AI spend is always ₹0 now**, because no tool uses a paid AI service (D9). `Store.AddAISpend` is where a cost would be recorded. Before that is ever used, keep the sums in a database, or a restart loses them.

---

## 12. Open decisions (ADRs to write)

| # | Decision | Options | Needed by |
|---|---|---|---|
| ADR-1 | PDF → Word quality path. LibreOffice is built, but text comes in boxes and Hindi is scrambled | Keep LibreOffice · Docling · commercial API · both | V1 |
| ADR-2 | PDF/A | Artifex Ghostscript licence · commercial SDK · defer | V2 |
| ADR-3 | Edit PDF text | Commercial SDK · local whiteout-and-retype only | V2 |
| ADR-4 | HEIC support | Native only · libheif-js (LGPL) · server · after patent review | V1 |
| ADR-6 | Ads on tool pages vs cross-origin isolation | No ads on tool pages · COEP-compatible ad provider | MVP |
| ADR-7 | Server region | DO BLR1 (default) · AWS ap-south-1 if enterprise customers ask | V1 |

---

## Appendix: Key licence references

- iLovePDF/Smallpdf/TinyWow research and the PRD: see `docs/PRD.md`.
- Check each library's `LICENSE` file at the pinned version. The CI licence allow-list (§3.3) is the enforcement point. Model licences are recorded in `packages/models/MANIFEST.json`.
