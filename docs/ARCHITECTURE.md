# [Website name] — Technical Architecture

| | |
|---|---|
| **Status** | Draft v1.0 |
| **Last updated** | 24 Dec 2026 |
| **Companion doc** | `docs/PRD.md` (feature IDs, releases and limits come from there) |
| **Stack** | Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui · Go · PostgreSQL |

---

## 1. Architecture at a glance

The architecture is **browser-first**. Every tool that can run well on the user's device runs there, in a Web Worker, using JS/WASM engines. The Go backend handles only what browsers can't do well: Office-quality conversion, heavy OCR, AI, accounts, billing and quotas.

```
                          ┌──────────────────────────── User's browser ────────────────────────────┐
                          │  Next.js UI (React, shadcn/ui)                                         │
                          │     │  postMessage (Comlink)                                           │
                          │     ▼                                                                  │
                          │  Web Workers ── engines: pdf-lib · PDF.js · qpdf.wasm · jSquash ·      │
                          │                 pica · tesseract.js · OpenCV.js · onnxruntime-web      │
                          │  Service worker (Serwist): caches app shell + engines → offline        │
                          └───────┬──────────────────────────────┬─────────────────────────────────┘
                                  │ HTML/JS (SSG)                │ only for ☁️ tools / account / billing
                                  ▼                              ▼
              ┌──────────────────────────────┐    ┌───────────────────────────────────────────────┐
              │ Vercel (Next.js, SSG/ISR)    │    │ DigitalOcean BLR1 (Bangalore)                  │
              │ Cloudflare DNS/WAF           │    │  Load balancer → Go API (stateless, ×2)        │
              │ Cloudflare R2 + CDN:         │    │  Go workers (River queue on Postgres)          │
              │  WASM engines, ML models,    │    │  Gotenberg (LibreOffice + Chromium), internal  │
              │  OCR language data           │    │  OCR/structure worker (Python, V1/V2)          │
              └──────────────────────────────┘    │  Managed PostgreSQL (+ pgvector)               │
                                                  │  Spaces (S3): job files, auto-deleted ≤ 1 h    │
                                                  └──────┬────────────────────────────┬────────────┘
                                                         │                            │
                                              Razorpay (UPI/cards)       LLM API (zero data retention)
                                              SES / MSG91 (OTP)          Sentry · Umami · uptime
```

### 1.1 Key decisions

| # | Decision | Why |
|---|---|---|
| D1 | Local processing by default; server only when needed | PRD differentiator #1. It also cuts server cost: most traffic costs us only static bandwidth. |
| D2 | Engines run in **Web Workers** behind one `Engine` interface | Keeps the UI responsive (INP ≤ 200 ms). Engines can be swapped without UI changes. |
| D3 | Engines and models are served from **R2 + CDN**, not Vercel | Large, immutable files. Avoids Vercel bandwidth overage. Cached forever by the service worker. |
| D4 | One **tool registry** (TypeScript, exported as JSON for Go) | Single source of truth for slugs, categories, processing mode, release, limits per plan. |
| D5 | Go monolith (API + workers from one codebase, two binaries) | Simple to run and deploy. Split later only if needed. |
| D6 | **River** (Postgres-backed queue) instead of Redis | One less service to run. Jobs are transactional with app data. |
| D7 | Server files go **directly browser → object storage** (presigned URLs) | The API never proxies large bodies. Size limits are enforced by the presigned policy. |
| D8 | Host the backend in **India (Bangalore)** | Latency for Indian users; data-residency story for privacy-conscious offices. |
| D9 | AI tools send **extracted text, not files** | Text is extracted in the browser (PDF.js / tesseract.js). Smaller uploads, less exposure. |
| D10 | **No AGPL** code anywhere. **No GPL/non-commercial** code shipped to the browser | Licence policy, §3. |

---

## 2. Tool-by-tool engine decisions

**Legend:** 🖥️ browser (Web Worker) · ☁️ server (Go worker / container) · Release from the PRD (MVP / V1 / V2).
All licences must be re-checked by the licence CI job (§3.3) whenever versions change.

### 2.1 Shared browser engines (used by many tools)

| Engine | Use | Licence |
|---|---|---|
| **pdf-lib** | Create/modify PDFs: merge, split, reorder, rotate, draw text/images, forms, metadata | MIT |
| **PDF.js** (`pdfjs-dist`) | Render pages (thumbnails, PDF → image), text extraction, open encrypted PDFs | Apache-2.0 |
| **qpdf** compiled to WASM (our own Emscripten build) | AES-256 encrypt/decrypt, structural repair, object-stream compression, linearise | Apache-2.0 |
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
| **Gotenberg** (Docker) | HTTP API over **LibreOffice** (Office → PDF) and **Chromium** (HTML/URL → PDF) | MIT (LibreOffice: MPL-2.0; Chromium: BSD-3) | Internal network only |
| **libvips** via **govips** | Server image ops (fallbacks, thumbnails) | libvips LGPL-2.1 (dynamically linked), govips MIT | Dynamic linking keeps us LGPL-compliant |
| **onnxruntime** + **onnxruntime_go** | Server inference (background removal fallback, inpainting) | MIT / MIT | |
| **excelize** | Write XLSX (tables → Excel) | BSD-3-Clause | |
| **Docling** (Python service) | PDF layout/table structure → Markdown/Excel | MIT | Check bundled model licences at integration time |
| **PaddleOCR** (Python service) | High-accuracy OCR, multilingual, tables (PP-Structure) | Apache-2.0 | V2 |
| **Real-ESRGAN** (ncnn build) | Upscale | BSD-3-Clause (ncnn-vulkan build: MIT) | Use official weights only; many community upscale models are non-commercial |
| **LaMa** | Inpainting / object removal | Apache-2.0 | V2 |
| **Calibre** `ebook-convert` | EPUB → PDF | GPL-3.0 | Runs as a separate server process, never distributed, so GPL obligations aren't triggered. Get a quick legal sign-off |

### 2.3 PDF tools

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Merge PDF | MVP | 🖥️ | `PDFDocument.copyPages` into a new doc; streamed ZIP not needed | pdf-lib (MIT), PDF.js thumbnails (Apache-2.0) |
| Split PDF | MVP | 🖥️ | Ranges / every N → multiple docs → ZIP | pdf-lib, fflate (MIT) |
| Compress PDF | MVP | 🖥️ | 1) Walk image XObjects, decode, downsample (pica), re-encode with MozJPEG at a chosen quality. 2) qpdf: object streams + recompress streams + remove unused objects. 3) Strip metadata/thumbnails (optional) | pdf-lib, pica, jSquash MozJPEG (Apache-2.0), qpdf.wasm (Apache-2.0) |
| Compress PDF to target size | MVP | 🖥️ | Binary search over image quality/DPI (max ~6 passes) until size ≤ target. If unreachable, return the best result plus a tip (grayscale, lower DPI) | Same as above |
| Organize pages | MVP | 🖥️ | Thumbnail grid (PDF.js) with drag-and-drop (dnd-kit, MIT) → pdf-lib rebuild | pdf-lib, PDF.js, dnd-kit (MIT) |
| Rotate PDF | MVP | 🖥️ | `page.setRotation` | pdf-lib |
| Remove / extract pages | MVP | 🖥️ | Copy selected pages | pdf-lib |
| Protect PDF | MVP | 🖥️ | AES-256 encryption (pdf-lib has no encryption) | qpdf.wasm (Apache-2.0) |
| Unlock PDF | MVP | 🖥️ | Decrypt with the user's password | qpdf.wasm |
| Add page numbers | V1 | 🖥️ | Draw text. Indic numerals/text shaped with harfbuzzjs | pdf-lib, fontkit, harfbuzzjs (MIT), Noto (OFL) |
| Add watermark | V1 | 🖥️ | Text/image, opacity, rotation, tiling | pdf-lib, harfbuzzjs |
| Crop PDF | V1 | 🖥️ | Set CropBox/MediaBox; visual crop UI | pdf-lib, PDF.js, Konva (MIT) |
| Sign PDF (visual self-sign) | V1 | 🖥️ | Draw/type/upload → PNG → place. **Not** a cryptographic signature (label it clearly) | signature_pad (MIT), Konva, pdf-lib |
| Fill PDF forms | V1 | 🖥️ | AcroForm fields (XFA is not supported: show a message) | pdf-lib |
| Flatten PDF | V1 | 🖥️ | `form.flatten()`. Annotations: render the page to an image and replace it as a fallback | pdf-lib, PDF.js |
| Annotate / basic edit | V1 | 🖥️ | Konva overlay on PDF.js render → write shapes/text/images with pdf-lib | Konva, PDF.js, pdf-lib |
| Redact PDF | V2 | 🖥️ | **Safe rasterising redaction**: render affected pages at 300 DPI, paint boxes, replace the page with the image, optionally OCR the rest back as an invisible text layer. Strip metadata, annotations, JS and attachments. (True object-level redaction needs a commercial SDK.) | PDF.js, pdf-lib, tesseract.js |
| Compare PDFs | V2 | 🖥️ | Extract text per page → diff → highlight overlay | PDF.js, jsdiff (BSD-3) |
| Repair PDF | V2 | 🖥️ → ☁️ fallback | qpdf.wasm reconstruct; if it fails, offer server qpdf / pdfcpu | qpdf (Apache-2.0), pdfcpu (Apache-2.0) |
| PDF/A | V2 | ☁️ | **Licence decision needed.** Ghostscript (the usual tool) is AGPL. Options: (a) buy an Artifex commercial Ghostscript licence; (b) a commercial PDF SDK; (c) for Office sources only, LibreOffice's PDF/A export. Validate output with **veraPDF** (dual GPLv3+/MPLv2+; use under MPL) | TBD |
| Edit PDF text | V2 | ☁️ / 🖥️ | **Licence decision needed.** No good permissive engine exists for true text reflow. Options: commercial SDK (e.g. Apryse, Nutrient), or a local "whiteout + retype" editor (cheap; good enough for forms) | TBD; local version: PDF.js + pdf-lib |
| Workflows | V2 | 🖥️ | Pipeline runner in one worker: each step's output buffer feeds the next; steps are tool-registry entries | Own code |

### 2.4 Image tools

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Compress image | MVP | 🖥️ | Decode → re-encode (MozJPEG / WebP / OxiPNG / lossy PNG) with a before/after slider | jSquash (Apache-2.0), UPNG.js (MIT) |
| Compress to target KB | MVP | 🖥️ | Binary search on quality, then scale down if needed; guarantees ≤ max KB and tries to stay ≥ min KB (exam forms reject *too small* files too) | jSquash, pica (MIT) |
| Resize image | MVP | 🖥️ | px / % / cm / mm / inch at DPI; write DPI into JPEG JFIF/EXIF | pica, piexifjs (MIT) |
| Crop image | MVP | 🖥️ | Ratios and passport presets | react-easy-crop (MIT) |
| **Exam photo & signature maker** | MVP | 🖥️ | Presets (JSON, §6.4) → face-centred auto-crop → resize → name/date-on-photo (canvas text, which shapes Hindi natively) → photo+signature joiner → compress into the KB range. Signature mode: threshold/clean background | MediaPipe face detector (Apache-2.0), pica, jSquash, own code |
| Rotate / flip | MVP | 🖥️ | Canvas transforms; batch | Native Canvas / OffscreenCanvas |
| Passport photo sheet | V1 | 🖥️ | Tile on A4/4×6 with cut marks → JPG or PDF | Canvas, pdf-lib |
| Watermark image | V1 | 🖥️ | Text/logo, tiling, batch | Canvas |
| Basic photo editor | V1 | 🖥️ | Brightness, contrast, sharpen (convolution), filters, text | Konva, Canvas filters |
| Remove background | V1 | 🖥️ (WebGPU/WASM) → ☁️ fallback | Segmentation model in a worker. **Models: BiRefNet-lite (MIT) or U²-Net/u2netp (Apache-2.0), exported to ONNX and quantised.** Avoid `@imgly/background-removal` (AGPL) and BRIA RMBG models (non-commercial licence) | onnxruntime-web (MIT); server: onnxruntime_go (MIT) |
| Blur faces / regions | V1 | 🖥️ | Detect faces → Gaussian/pixelate | MediaPipe (Apache-2.0) |
| Upscale image | V2 | ☁️ | 2×/4× on a CPU worker (GPU later) | Real-ESRGAN ncnn (BSD-3 / MIT) |
| Collage / meme maker | V2 | 🖥️ | Templates on Konva | Konva |
| Remove object / cleanup | V2 | ☁️ | Mask drawn in the browser → LaMa inpainting | LaMa (Apache-2.0), onnxruntime |

### 2.5 Converters

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| JPG/PNG/WebP/HEIC → PDF | MVP | 🖥️ | Decode → embed (JPEG passthrough without re-encode where possible) | pdf-lib, jSquash. **HEIC:** see note below |
| PDF → JPG/PNG | MVP | 🖥️ | Render at chosen DPI → encode → ZIP | PDF.js, jSquash, fflate |
| Image format converter | MVP | 🖥️ | JPG ↔ PNG ↔ WebP ↔ AVIF; HEIC → JPG | jSquash (AVIF via libaom, BSD-2) |
| Word → PDF | V1 | ☁️ | Gotenberg `/forms/libreoffice/convert`; Indic fonts installed in the image | Gotenberg (MIT), LibreOffice (MPL-2.0), Noto (OFL) |
| Excel ↔ PDF, PPT → PDF | V1 | ☁️ | Office → PDF via Gotenberg. **PDF → Excel:** Docling table extraction → excelize | Gotenberg, Docling (MIT), excelize (BSD-3) |
| PDF → PowerPoint | V1 | 🖥️ | Image-based slides (one rendered page per slide), clearly labelled "not editable". Editable PPTX: commercial API later | PDF.js, PptxGenJS (MIT) |
| PDF → Word | V1 | ☁️ | **Quality decision needed.** Start with Docling (structure → Markdown → DOCX via our Go writer) for text documents. Evaluate a pay-per-use commercial API for layout-faithful output (Pro only). Avoid `pdf2docx` (depends on PyMuPDF, which is AGPL) | Docling (MIT); commercial API TBD |
| HTML / URL → PDF | V2 | ☁️ | Gotenberg Chromium. **SSRF guard:** resolve DNS in Go, block private/link-local IPs, 20 s timeout, no file:// | Gotenberg, Chromium (BSD-3) |
| PDF → text / Markdown | V1 | 🖥️ | PDF.js text items → heuristics for headings/lists; server Docling option for complex layouts | PDF.js; Docling (MIT) |
| TXT → PDF | V2 | 🖥️ | Paginate, shape with harfbuzzjs, embed Noto | pdf-lib, harfbuzzjs, fontkit |
| EPUB → PDF | V2 | ☁️ | `ebook-convert` in an isolated container | Calibre (GPL-3.0, server-only) |

> **HEIC note:** HEIC decoding means libheif (LGPL-3.0) plus HEVC patents. Plan: (1) use native decoding where the browser supports it (Safari); (2) otherwise load **libheif-js** as a *separate, dynamically loaded* WASM module (LGPL-compliant: unmodified, replaceable, with the licence notice shown), or fall back to a server conversion. **Get a legal review on HEVC patent exposure before V1.**

### 2.6 Scanner and OCR

| Tool | Release | Where | Implementation | Libraries (licence) |
|---|---|---|---|---|
| Scan to PDF (camera) | MVP | 🖥️ | `getUserMedia` → live edge detection → capture → perspective warp → B/W/enhance filters → multi-page → PDF | OpenCV.js (Apache-2.0), jscanify (MIT), pdf-lib |
| OCR → searchable PDF | V1 | 🖥️ | tesseract.js per page (multi-threaded if cross-origin isolated) → per-page PDF with text layer → merge | tesseract.js (Apache-2.0), tessdata_fast (Apache-2.0), pdf-lib |
| Indian-language OCR | V1 | 🖥️ | Language data downloaded on demand from R2, cached by the service worker | Same |
| Image → text | V1 | 🖥️ | Quick OCR → clipboard | tesseract.js |
| ID card to one page | V1 | 🖥️ | Two captures → auto-crop → place on one A4 | OpenCV.js, pdf-lib |
| High-accuracy OCR + tables → Excel | V2 | ☁️ | PaddleOCR PP-OCR + PP-Structure → excelize | PaddleOCR (Apache-2.0), excelize (BSD-3) |

### 2.7 AI tools

All AI tools are ☁️ and opt-in. **Text is extracted in the browser** (PDF.js, or tesseract.js for scans) and only the text is sent. The Go API calls the LLM through a provider interface (`internal/ai/provider`), so the vendor can be swapped. Use a provider tier with **zero data retention and no training on inputs**, written into the contract.

| Tool | Release | Implementation | Libraries / services |
|---|---|---|---|
| Summarise PDF | V1 | Chunk → map-reduce summary; English/Hindi output | LLM API |
| Chat with PDF | V2 | Chunk → embeddings → **pgvector** (session-scoped, deleted after 1 h) → retrieve → answer with page cites; SSE streaming | LLM + embeddings API; pgvector (PostgreSQL licence) |
| Translate PDF | V2 | Translate text blocks; rebuild the PDF with harfbuzzjs + Noto (layout kept where possible). Later: self-host **IndicTrans2** (MIT) on GPU for cost | LLM or IndicTrans2 |
| Question generator | V2 | Structured JSON output (MCQ / flashcards) | LLM |
| Smart rename / sort scans | V2 | First-page text → name/category suggestions | LLM (small model) |
| Invoice data extraction | V2 | JSON-schema extraction + GSTIN checksum/regex validation in Go → CSV | LLM; own validator |

### 2.8 Platform pieces

| Concern | Choice | Licence |
|---|---|---|
| Framework / UI | Next.js, React, Tailwind CSS, shadcn/ui (Radix UI) | MIT |
| i18n | next-intl (English + Hindi at MVP) | MIT |
| PWA / offline | Serwist (service worker for Next.js) | MIT |
| File input | react-dropzone | MIT |
| Client state / data | Zustand, TanStack Query, Zod | MIT |
| Monorepo | pnpm workspaces + Turborepo | MIT |
| Testing | Vitest, Playwright | MIT / Apache-2.0 |
| Go HTTP | chi, httprate | MIT |
| Go DB | pgx, sqlc (codegen), goose (migrations) | MIT |
| Job queue | River (Postgres) | MPL-2.0 (using it unmodified is fine) |
| Object storage client | aws-sdk-go-v2 (S3 API → DO Spaces) | Apache-2.0 |
| OAuth | golang.org/x/oauth2 | BSD-3 |
| Payments | Razorpay (subscriptions, UPI AutoPay, cards) | Service; official Go SDK (MIT) |
| Email OTP | Amazon SES (ap-south-1) or Resend | Service |
| SMS OTP | MSG91 (or similar); needs **TRAI DLT** sender/template registration | Service |
| Web analytics | **Umami**, self-hosted, cookieless (avoid Plausible CE: AGPL) | MIT |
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

- **Tool pages, hubs, exam preset pages, blog, legal:** statically generated (`generateStaticParams` from the tool registry × locales `en`, `hi`). Fast first paint, best SEO.
- **Dashboard, billing, settings:** client-rendered, behind auth; data via the Go API (cookie session).
- **Engines:** never in the initial bundle. Each tool's client component `import()`s its worker on first interaction or idle; the worker fetches WASM/models from `assets.<domain>` (R2 + CDN) with `Cache-Control: public, max-age=31536000, immutable` and versioned paths.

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
  limits: Record<PlanId, { maxFileMB: number; maxFiles: number; maxPages?: number }>;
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
- No file names or content in analytics events (enforced by a typed event schema).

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
│       │   │   │   ├── pricing/page.tsx
│       │   │   │   ├── how-it-works/page.tsx
│       │   │   │   ├── about/ contact/ help/ status/
│       │   │   │   └── legal/[doc]/page.tsx      # privacy, terms, refund, cookies, grievance, open-source
│       │   │   ├── tools/
│       │   │   │   ├── page.tsx                  # All tools
│       │   │   │   └── [category]/page.tsx       # pdf, image, convert, scan-ocr, ai
│       │   │   ├── [tool]/page.tsx               # One page per tool slug (SSG)
│       │   │   ├── exam-photo/
│       │   │   │   ├── page.tsx
│       │   │   │   └── [exam]/page.tsx
│       │   │   ├── blog/ [slug]/ category/[cat]/
│       │   │   ├── (auth)/login/ signup/ verify/
│       │   │   └── (app)/dashboard/
│       │   │       ├── page.tsx  history/  presets/  files/  billing/  settings/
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
│   │   │   └── worker/main.go            # River workers + periodic janitor
│   │   ├── internal/
│   │   │   ├── httpx/                    # router, middleware (auth, rate limit, CORS, request IDs)
│   │   │   ├── auth/                     # OTP, Google OAuth, sessions
│   │   │   ├── users/  presets/  history/
│   │   │   ├── quota/                    # plan limits from tools.json, usage counters
│   │   │   ├── jobs/                     # job lifecycle, presigned URLs, SSE progress
│   │   │   ├── processors/               # one per server tool: office2pdf, pdf2docx, ocr, upscale…
│   │   │   ├── storage/                  # S3 client, key scheme, deleter
│   │   │   ├── ai/ provider/ chat/       # LLM provider interface, chunking, pgvector
│   │   │   ├── billing/                  # Razorpay, webhooks, invoices (GST)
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

Base: `https://api.<domain>/v1`. JSON over HTTPS. Auth: an opaque session token in an `HttpOnly; Secure; SameSite=Lax` cookie (web) or `Authorization: Bearer` (V2 API keys). Anonymous callers get a signed random `anon_id` cookie for quotas. Errors use RFC 9457 problem JSON.

**MVP note:** MVP has no accounts and no server tools, so only the endpoints marked **MVP** need to exist at launch.

### 6.1 Public / config

| Method | Path | Purpose | Release |
|---|---|---|---|
| GET | `/healthz`, `/readyz` | Health checks | MVP |
| GET | `/config/tools` | Tool registry + limits per plan (also bundled statically) | MVP |
| GET | `/config/exam-presets` | Versioned exam presets (also bundled statically) | MVP |
| POST | `/exam-presets/{id}/reports` | "This spec is wrong" report | MVP |
| POST | `/feedback` | Feedback form / contact | MVP |

### 6.2 Auth and account

| Method | Path | Purpose | Release |
|---|---|---|---|
| POST | `/auth/otp/request` | Send an email or SMS OTP `{channel, destination}` | V1 |
| POST | `/auth/otp/verify` | Verify → create session | V1 |
| GET | `/auth/google/start` · `/auth/google/callback` | Google OAuth | V1 |
| POST | `/auth/logout` | Revoke session | V1 |
| GET / PATCH | `/me` | Profile, locale, history setting | V1 |
| DELETE | `/me` | Delete account immediately (DPDP erasure) | V1 |
| GET | `/me/export` | Data export (JSON) | V1 |
| GET / POST | `/me/consents` | Consent records (DPDP) | V1 |
| GET | `/quota` | Today's usage vs limits (anon or user) | V1 |

### 6.3 Server jobs (☁️ tools)

| Method | Path | Purpose | Release |
|---|---|---|---|
| POST | `/jobs` | Create job `{tool, options, files:[{size, mime}]}` → quota check → `{jobId, uploads:[{url, fields}]}` (presigned POST with a content-length-range limit) | V1 |
| POST | `/jobs/{id}/start` | Confirm uploads finished → enqueue | V1 |
| GET | `/jobs/{id}` | Status, progress %, queue position, error code | V1 |
| GET | `/jobs/{id}/events` | Server-sent events for progress | V1 |
| GET | `/jobs/{id}/result` | Presigned download URL(s), valid 15 min | V1 |
| DELETE | `/jobs/{id}` | "Delete my files now" (inputs + outputs) | V1 |

### 6.4 AI

| Method | Path | Purpose | Release |
|---|---|---|---|
| POST | `/ai/summarize` | `{text, pages, style, lang}` → summary (SSE) | V1 |
| POST | `/ai/chat/sessions` | Upload extracted text chunks → embed → `{sessionId}` (1 h TTL) | V2 |
| POST | `/ai/chat/sessions/{id}/messages` | Ask → streamed answer with page cites | V2 |
| DELETE | `/ai/chat/sessions/{id}` | Delete now | V2 |
| POST | `/ai/translate` | Text blocks → translated blocks | V2 |
| POST | `/ai/questions` | Text → MCQs/flashcards | V2 |
| POST | `/ai/extract/invoice` | Text → validated JSON | V2 |

### 6.5 History, presets, billing

| Method | Path | Purpose | Release |
|---|---|---|---|
| GET / DELETE | `/history` · `/history/{id}` | Task history (metadata) | V1 |
| GET / POST / PATCH / DELETE | `/presets` · `/presets/{id}` | Saved tool options / workflows | V1 |
| GET | `/plans` | Plans and ₹ prices | V1 |
| POST | `/billing/checkout` | Create a Razorpay subscription (or a one-time order for a day pass) → checkout params | V1 |
| GET | `/billing/subscription` | Current plan, renewal date | V1 |
| POST | `/billing/cancel` | Cancel at period end (one tap) | V1 |
| GET | `/billing/invoices` · `/billing/invoices/{id}.pdf` | GST invoices | V1 |
| POST | `/webhooks/razorpay` | Signed webhook (idempotent) | V1 |

### 6.6 Later

| Method | Path | Purpose | Release |
|---|---|---|---|
| CRUD | `/files` | Pro encrypted cloud storage | V2 |
| CRUD | `/teams`, `/teams/{id}/members` | Team plan | V2 |
| CRUD | `/api-keys` | Developer API keys | V2 |
| POST | `/public/v1/{tool}` | Public API for businesses (same job pipeline) | V2 |

---

## 7. Database (PostgreSQL 16 + pgvector)

Money is stored in **paise** (`bigint`). Timestamps are `timestamptz`. IDs are UUIDv7 (time-ordered). **No file names or file contents are stored** unless the user turns on named history.

```sql
-- Identity & auth -----------------------------------------------------------
CREATE TABLE users (
  id            uuid PRIMARY KEY,
  email         citext UNIQUE,
  phone_e164    text UNIQUE,
  google_sub    text UNIQUE,
  display_name  text,
  locale        text NOT NULL DEFAULT 'en',
  history_mode  text NOT NULL DEFAULT 'metadata',   -- off | metadata | named
  created_at    timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz
);

CREATE TABLE auth_otps (
  id             uuid PRIMARY KEY,
  channel        text NOT NULL,                      -- email | sms
  destination_h  bytea NOT NULL,                     -- HMAC of email/phone
  code_hash      bytea NOT NULL,
  attempts       int  NOT NULL DEFAULT 0,
  expires_at     timestamptz NOT NULL,
  consumed_at    timestamptz
);

CREATE TABLE sessions (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  bytea NOT NULL UNIQUE,
  user_agent  text,
  ip_prefix   inet,                                  -- truncated /24 (v4) or /48 (v6)
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz
);

CREATE TABLE consents (
  user_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  purpose         text NOT NULL,                     -- account, marketing, ai_processing…
  notice_version  text NOT NULL,
  granted_at      timestamptz NOT NULL,
  withdrawn_at    timestamptz,
  PRIMARY KEY (user_id, purpose, notice_version)
);

-- Plans, billing --------------------------------------------------------------
CREATE TABLE plans (
  id            text PRIMARY KEY,                    -- free, day_pass, pro_monthly, pro_yearly, student_yearly
  price_paise   bigint NOT NULL,
  currency      text NOT NULL DEFAULT 'INR',
  interval      text,                                -- day | month | year | null
  limits        jsonb NOT NULL,                      -- mirrors tools.json plan limits
  active        boolean NOT NULL DEFAULT true
);

CREATE TABLE subscriptions (
  id                    uuid PRIMARY KEY,
  user_id               uuid NOT NULL REFERENCES users(id),
  plan_id               text NOT NULL REFERENCES plans(id),
  provider              text NOT NULL DEFAULT 'razorpay',
  provider_sub_id       text UNIQUE,
  status                text NOT NULL,               -- active | past_due | cancelled | expired
  current_period_start  timestamptz,
  current_period_end    timestamptz,
  cancel_at_period_end  boolean NOT NULL DEFAULT false,
  reminder_sent_at      timestamptz,                 -- 3-day renewal reminder (PRD §7.3)
  created_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id                   uuid PRIMARY KEY,
  user_id              uuid NOT NULL REFERENCES users(id),
  subscription_id      uuid REFERENCES subscriptions(id),
  provider_payment_id  text UNIQUE NOT NULL,
  amount_paise         bigint NOT NULL,
  gst_paise            bigint NOT NULL,
  method               text,                         -- upi | card | netbanking
  status               text NOT NULL,                -- captured | refunded | failed
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE invoices (
  id              uuid PRIMARY KEY,
  payment_id      uuid NOT NULL UNIQUE REFERENCES payments(id),
  invoice_number  text NOT NULL UNIQUE,              -- GST-compliant sequential series
  buyer_gstin     text,
  pdf_key         text NOT NULL,                     -- stored in the 'records' bucket (kept for tax law)
  issued_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_events (
  id           uuid PRIMARY KEY,
  provider     text NOT NULL,
  event_id     text NOT NULL,
  payload      jsonb NOT NULL,
  received_at  timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (provider, event_id)
);

-- Quotas & jobs ---------------------------------------------------------------
CREATE TABLE usage_counters (
  subject     text NOT NULL,                         -- 'u:<user_id>' or 'a:<anon_id>'
  day         date NOT NULL,                         -- IST day
  kind        text NOT NULL,                         -- server_task | ai_task | ai_pages | ocr_pages
  count       int  NOT NULL DEFAULT 0,
  PRIMARY KEY (subject, day, kind)
);

CREATE TABLE jobs (
  id             uuid PRIMARY KEY,
  user_id        uuid REFERENCES users(id) ON DELETE SET NULL,
  anon_id        text,
  tool_slug      text NOT NULL,
  status         text NOT NULL,                      -- awaiting_upload | queued | running | done | failed | deleted
  options        jsonb NOT NULL DEFAULT '{}',        -- never contains file names
  input_count    int  NOT NULL,
  input_bytes    bigint NOT NULL,
  output_bytes   bigint,
  priority       smallint NOT NULL DEFAULT 0,        -- Pro > free at peak
  error_code     text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  started_at     timestamptz,
  finished_at    timestamptz,
  files_expire_at timestamptz NOT NULL,              -- created_at + 1h (15 min for signature tools)
  files_deleted_at timestamptz
);
CREATE INDEX jobs_expiry_idx ON jobs (files_expire_at) WHERE files_deleted_at IS NULL;

CREATE TABLE job_objects (
  id           uuid PRIMARY KEY,
  job_id       uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  role         text NOT NULL,                        -- input | output
  storage_key  text NOT NULL UNIQUE,                 -- random; no file names
  bytes        bigint,
  expires_at   timestamptz NOT NULL,
  deleted_at   timestamptz
);
CREATE INDEX job_objects_expiry_idx ON job_objects (expires_at) WHERE deleted_at IS NULL;

-- User data -------------------------------------------------------------------
CREATE TABLE history_entries (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tool_slug   text NOT NULL,
  processing  text NOT NULL,                         -- local | server
  file_label  text,                                  -- only when history_mode = 'named'
  bytes_in    bigint,
  bytes_out   bigint,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE presets (
  id          uuid PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL,                         -- tool | workflow
  tool_slug   text,
  name        text NOT NULL,
  options     jsonb,                                 -- tool options
  steps       jsonb,                                 -- workflow steps
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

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

-- AI (V1/V2) --------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE ai_sessions (
  id          uuid PRIMARY KEY,
  user_id     uuid REFERENCES users(id) ON DELETE CASCADE,
  anon_id     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL                   -- +1h; janitor deletes the session + chunks
);
CREATE TABLE ai_chunks (
  session_id  uuid NOT NULL REFERENCES ai_sessions(id) ON DELETE CASCADE,
  idx         int  NOT NULL,
  page        int,
  content     text NOT NULL,
  embedding   vector(1024),
  PRIMARY KEY (session_id, idx)
);

-- Ops -----------------------------------------------------------------------------
CREATE TABLE feedback (
  id uuid PRIMARY KEY, tool_slug text, rating smallint, message text,
  locale text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE audit_log (
  id uuid PRIMARY KEY, user_id uuid, action text NOT NULL,       -- login, plan_change, refund, delete_account…
  meta jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
-- River creates its own river_* tables via its migration.
```

**Retention:** `jobs`/`job_objects` rows are kept 30 days (abuse and analytics), then aggregated into daily counts and deleted. `usage_counters` 90 days. `auth_otps` 24 h. Payments, invoices and audit logs are kept as tax law requires (with a minimal user reference after account deletion).

---

## 8. File storage and auto-delete

### 8.1 Local tools (🖥️)

Nothing is stored server-side. In the browser: files live in worker memory as `ArrayBuffer`s. Object URLs are revoked after download or "Start over". Nothing is written to IndexedDB/OPFS (except Pro "resume large job", V2, wiped on completion). Closing the tab frees everything.

### 8.2 Server jobs (☁️)

**Buckets (DigitalOcean Spaces, BLR1, private, server-side encryption, versioning OFF, no backups):**

| Bucket | Contents | Retention |
|---|---|---|
| `jobs-blr1` | Job inputs and outputs | **≤ 1 hour** (signature-related: 15 min) |
| `records-blr1` | GST invoice PDFs | Per tax law |
| `user-files-blr1` (V2) | Pro cloud storage, **client-side encrypted** (AES-GCM via WebCrypto; we never hold keys) | Until the user deletes it |

**Key scheme:** `jobs/{yyyy}/{mm}/{dd}/{hh}/{jobId}/{in|out}/{n}` with random IDs and no file names. The hour prefix makes sweeps cheap.

**Lifecycle of one job:**

```
1. POST /jobs → quota check → presigned POST (content-length-range = plan limit, expires 10 min)
2. Browser uploads directly to Spaces (TLS)
3. POST /jobs/{id}/start → River job enqueued
4. Worker: download to tmpfs (/dev/shm, RAM-backed) → process in a sandboxed container
           → upload output → DELETE inputs immediately → wipe tmpfs (defer)
5. GET /jobs/{id}/result → presigned GET (15 min)
6. Deletion (whichever comes first):
   a. User clicks "Delete now"            → DELETE /jobs/{id}
   b. Janitor (River periodic, every 5 min): delete objects with expires_at < now()
   c. Hour-prefix sweep (every 15 min): delete any object under prefixes older than 2 h
      (catches orphans with no DB row, e.g. an abandoned upload)
   d. Bucket lifecycle rule: expire everything under jobs/ after 1 day
      (backstop only; lifecycle rules run in whole days)
7. Alert (Sentry + uptime check) if any object older than 2 h is found
```

**Processing sandbox:** converters (Gotenberg, Calibre, Python workers) run with no outbound network, a read-only root FS, a non-root user, CPU/memory limits, a 60 s timeout per job (120 s Pro), and a seccomp default profile. Inputs are type-sniffed (magic bytes) and size/page-count checked before processing, to defend against decompression and PDF bombs.

**Logs:** never log storage keys together with user IDs, and never log file names or content.

### 8.3 AI data

Only extracted text is sent. `ai_sessions`/`ai_chunks` expire after 1 h and the janitor deletes them. The LLM vendor has zero retention and no training (contractual). Prompts and responses aren't logged; only token counts.

---

## 9. Security essentials

- Cloudflare WAF and rate limits in front of the API; app-level `httprate` per IP/anon_id/user.
- Sessions: opaque 256-bit tokens, stored hashed; rotated on login; 30-day expiry.
- OTP: 6 digits, 5 attempts, 10 min expiry, resend throttling; SMS via DLT-registered templates.
- Razorpay webhooks: signature verification plus idempotency via `webhook_events`.
- Secrets in the DO/GitHub secret stores; least-privilege Spaces keys (the API can only create presigned URLs; workers get object read/write/delete on `jobs/` only).
- Dependency and licence scanning in CI; container image scanning (Trivy, Apache-2.0).
- HTML/URL → PDF: SSRF guard (§2.5).
- Optional ClamAV scan for server uploads (GPL-2.0, runs as a separate daemon; server-side only).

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
| Gotenberg | — | 2 CPU-optimised droplets | Autoscaled pool |
| Python workers (Docling/PaddleOCR) | — | 1 droplet (Docling) | +PaddleOCR; GPU on demand for upscale/inpaint |
| PostgreSQL | DO Managed, smallest plan | Larger plan + standby | Larger + read replica |
| Object storage | — | DO Spaces BLR1 | Same (+ user-files bucket) |
| Analytics | Umami on a small droplet | Same | Same |
| Errors / uptime | Sentry free, uptime monitor free | Sentry team plan | Same |

**Deploys:** GitHub Actions. Web → Vercel (preview per PR). API/workers → images pushed to GHCR → droplets pull via `docker compose` (Terraform-managed infra). Zero-downtime via LB health checks.

### 10.2 Monthly cost estimate

Rough estimates in USD (₹ at ~₹88/$). They are based on published starting prices and **must be checked in each provider's calculator before committing**. Usage-based items (AI, SMS, a PDF→Office API) scale with traffic and are capped by plan quotas.

| Item | MVP | V1 (~0.5–1M MAU) | V2 (1M+ MAU) |
|---|---|---|---|
| Vercel Pro (1 seat; 1 TB transfer included) | $20 | $20–60 | $40–150 |
| Cloudflare (DNS, CDN) + R2 (engines/models; free egress) | $0–5 | $5 | $5–25 |
| Go API droplets (+ load balancer from V1) | $6 | ~$60 | ~$150 |
| Worker droplets (Go + Gotenberg ×2 + Python) | — | ~$200–260 | ~$400–700 |
| GPU on demand (upscale/inpaint) | — | — | ~$100–300 |
| Managed PostgreSQL | $15 | ~$30–60 | ~$120–200 |
| Spaces (object storage + transfer) | — | $5–10 | $10–30 |
| Umami droplet | $6 | $6 | $12 |
| Sentry / uptime / logs | $0 | $26 | $26–80 |
| Email (SES) + SMS OTP (MSG91) | — | ~$20–40 | ~$60–150 |
| LLM API (capped by AI quotas) | — | ~$50–150 | ~$300–800 |
| PDF→Office commercial API (Pro only, if chosen) | — | ~$0–100 | ~$100–300 |
| Domain, misc | ~$2 | ~$2 | ~$5 |
| **Total / month** | **≈ $50–55 (≈ ₹4,500)** | **≈ $430–850 (≈ ₹38k–75k)** | **≈ $1.3k–2.9k (≈ ₹1.1–2.6 lakh)** |

**Break-even check (V1):** Pro at ₹99/month incl. 18% GST → ₹83.9 ex-GST → ~₹82 after ~2% gateway fee ≈ **$0.93 net per subscriber per month**. A $640 midpoint V1 bill needs **~690 paying Pro users** (or a mix with yearly plans and day passes). That's ~0.1% of 700k MAU, well within the PRD's ≥ 3% conversion target for signed-in users.

**Cost levers:** keep tools local (the biggest lever); serve engines from R2, not Vercel; queue free server jobs at peak instead of scaling; cache AI summaries per document hash (only when the user opts in); move translation to self-hosted IndicTrans2 when volume justifies a GPU.

---

## 11. Observability and testing

- **Real-user monitoring:** Core Web Vitals by device class; per-tool success rate, duration and engine fallback rate (no file data).
- **Server:** request latency, queue depth, job duration per tool, object-age alert (> 2 h), LibreOffice crash rate.
- **Golden-file tests:** each engine runs against `tests/fixtures/golden` (encrypted, broken, scanned, Devanagari, 500-page, huge-image PDFs) in CI with Playwright (real Chromium/WebKit).
- **Performance budgets in CI:** initial JS ≤ 200 KB gzip per tool page; Lighthouse CI for LCP/CLS on a throttled mobile profile.
- **Privacy test:** no non-asset network calls during local processing (§4.5).

---

## 12. Open decisions (ADRs to write)

| # | Decision | Options | Needed by |
|---|---|---|---|
| ADR-1 | PDF → Word quality path | Docling only · commercial API for Pro · both | V1 |
| ADR-2 | PDF/A | Artifex Ghostscript licence · commercial SDK · defer | V2 |
| ADR-3 | Edit PDF text | Commercial SDK · local whiteout-and-retype only | V2 |
| ADR-4 | HEIC support | Native only · libheif-js (LGPL) · server · after patent review | V1 |
| ADR-5 | LLM vendor and region | Compare zero-retention terms, Hindi quality, ₹ cost | V1 |
| ADR-6 | Ads on tool pages vs cross-origin isolation | No ads on tool pages · COEP-compatible ad provider | MVP |
| ADR-7 | Server region | DO BLR1 (default) · AWS ap-south-1 if enterprise customers ask | V1 |

---

## Appendix: Key licence references

- iLovePDF/Smallpdf/TinyWow research and the PRD: see `docs/PRD.md`.
- Check each library's `LICENSE` file at the pinned version. The CI licence allow-list (§3.3) is the enforcement point. Model licences are recorded in `packages/models/MANIFEST.json`.
