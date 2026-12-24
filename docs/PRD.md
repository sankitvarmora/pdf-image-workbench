# [Website name] — Product Requirements Document

| | |
|---|---|
| **Product** | [Website name]: a PDF and image workbench |
| **Doc owner** | Product |
| **Status** | Draft v1.0 |
| **Last updated** | 24 Dec 2026 |
| **Target market** | India first (students, office workers, small businesses), global later |

---

## 1. Summary

[Website name] is a web workbench for everyday PDF and image work: merge, compress, convert, resize, scan, OCR and more. Most tools run **inside the user's browser**, so files never leave the device. It is built for Indian users: exam-form photo presets, KB-exact compression, and Indian-language UI and OCR.

The site is **100% free for everyone**. There is no login, no signup, no paid plan and no payment. Every visitor has the same tools and the same limits (§7).

### 1.1 Why now

- **The incumbents upload every file.** iLovePDF, Smallpdf and TinyWow all process on their servers. India's NIC/MeitY cyber guidelines tell government staff not to use external sites to convert or compress documents, and privacy-aware companies copy that rule.
- **Their free tiers frustrate users.** Smallpdf allows about 2 tasks a day. iLovePDF caps files and MB per task. TinyWow adds ads, captchas and slower processing.
- **People don't trust their billing.** Smallpdf's Trustpilot reviews are full of trials that silently became annual charges. We never charge, so there is nothing to distrust.
- **India-specific needs go unserved.** Exam photo/signature resizing, "compress to under 50 KB" and Aadhaar/statement unlocking are huge, recurring searches. Today small, ad-heavy single-purpose sites serve them.
- **Adobe now gives basic PDF tools away free in India** (with an account). Being "free" alone won't win. Being **free, private, instant, signup-free and built for India** can.

---

## 2. Product vision

> **Every PDF and image task an Indian student, office worker or shop owner faces, done in seconds, on their own device, without signing up, and without their files ever leaving their hands.**

### 2.1 Three key differentiators

| # | Differentiator | What it means in the product | How we prove it to users |
|---|---|---|---|
| 1 | **Privacy-first browser processing** | Core tools run client-side (WebAssembly + JS). No upload, no server copy, nothing to delete. Server processing is opt-in, clearly labelled, and only used for heavy jobs (Office-quality conversion, large OCR, AI). | A "Processed on your device: 0 bytes uploaded" badge on every local tool. A public "How it works" page. Tools keep working with Wi-Fi off (PWA). Each tool's page lists exactly which network calls it makes. |
| 2 | **Speed** | No upload or download wait. Tool pages are light (≤ 200 KB JS before the engine is needed). WASM engines load lazily and stay cached. Works on mid-range Android over 4G. | A visible timer ("Done in 1.4 s"). Core Web Vitals in the green. Speed comparisons in marketing. |
| 3 | **Free for everyone, no signup** | Every tool works with no account, no email and no captcha. There is one set of limits, and it is the same for every visitor. | No login wall and no paywall, ever. The limits are published on the site. |

### 2.2 Goals and success metrics (first 12 months)

| Goal | Metric | Target |
|---|---|---|
| Acquisition | Monthly active users | 1M by month 12 |
| Activation | % of tool-page visitors who download a result | ≥ 70% |
| Speed | Median time from file drop to download ready (local tools) | ≤ 3 s for a 10 MB PDF on a mid-range Android |
| Retention | 30-day returning users | ≥ 25% |
| SEO | Tool pages in top 3 for target Indian queries (e.g. "SSC photo resize 20kb") | 30 queries |

### 2.3 Non-goals (for now)

- A full Acrobat-style desktop editor (deep text reflow, layout editing).
- Enterprise e-signature workflows (request-to-sign, audit trails). Possibly V2+.
- Video and audio tools.
- Native mobile apps. The PWA covers mobile until V2.
- Accounts, paid plans and payments. This is a permanent decision, not a later phase.

---

## 3. Target users and personas

| Persona | Who | Top jobs | Pain today |
|---|---|---|---|
| **Priya, the exam aspirant / student** | 18–26, Tier 2/3 city, mid-range Android, prepaid data | Resize photo/signature to exact KB for SSC/UPSC/bank forms; merge marksheets; compress PDFs for portals; scan notes to PDF | Form rejects uploads; confusing px/KB rules; ad-heavy sites; data cost |
| **Rahul, the office worker** | 25–45, works on a laptop, handles HR, finance and admin documents | Merge/split reports; PDF ↔ Word/Excel; unlock bank statements; sign forms; compress for email | Company policy bans upload sites; daily limits; watermarks |
| **Meena, the small-business owner** | Shop or service business, phone-first, files GST | Invoices to PDF; combine bill scans; product photos (remove background, resize); share on WhatsApp | Pays for tools she rarely uses; trial traps; English-only UI |

---

## 4. Feature list

**Release key:** **MVP** = launch (month 0–3) · **V1** = month 4–6 · **V2** = month 7–12
**Processing:** 🖥️ Local (in the browser) · ☁️ Server (opt-in, clearly labelled)

### 4.1 PDF tools

| Feature | Description | Processing | Release |
|---|---|---|---|
| Merge PDF | Combine files; drag to reorder; page thumbnails | 🖥️ | **MVP** |
| Split PDF | By range, every N pages, or extract selected pages | 🖥️ | **MVP** |
| Compress PDF | Presets (Low / Recommended / Extreme) | 🖥️ | **MVP** |
| Compress PDF to target size | "Under 100 KB / 200 KB / 1 MB / custom". Iterates quality until it fits | 🖥️ | **MVP** |
| Organize pages | Reorder, rotate, delete and duplicate pages visually | 🖥️ | **MVP** |
| Rotate PDF | All or selected pages | 🖥️ | **MVP** |
| Remove / extract pages | Visual picker | 🖥️ | **MVP** |
| Protect PDF | Add a password (AES-256) | 🖥️ | **MVP** |
| Unlock PDF | Remove a password the user knows (e.g. e-Aadhaar, bank statements) | 🖥️ | **MVP** |
| Add page numbers | Position, format, start number, skip first page | 🖥️ | V1 |
| Add watermark | Text or image; opacity, rotation, tiling | 🖥️ | V1 |
| Crop PDF | Visual crop box; apply to all or selected pages | 🖥️ | V1 |
| Sign PDF (self-sign) | Draw, type or upload a signature; place on the page; save | 🖥️ | V1 |
| Fill PDF forms | Fill AcroForm fields; flatten | 🖥️ | V1 |
| Flatten PDF | Flatten forms and annotations | 🖥️ | V1 |
| Annotate / basic edit | Add text, shapes, highlight, whiteout, images | 🖥️ | V1 |
| Redact PDF | True removal of selected areas or search hits | 🖥️ | V2 |
| Compare PDFs | Side-by-side text diff | 🖥️ | V2 |
| Repair PDF | Rebuild broken cross-reference tables | 🖥️ / ☁️ fallback | V2 |
| PDF/A | Convert for archiving | ☁️ | V2 |
| Edit PDF text | Edit existing text runs | ☁️ | V2 |
| Workflows | Chain tools ("merge → compress to 200 KB → protect") and save as a preset | 🖥️ | V2 |

### 4.2 Image tools

| Feature | Description | Processing | Release |
|---|---|---|---|
| Compress image | JPG/PNG/WebP; quality slider; before/after preview | 🖥️ | **MVP** |
| Compress image to target KB | "Under 20 / 50 / 100 KB / custom" | 🖥️ | **MVP** |
| Resize image | By px, %, cm/mm/inch at a set DPI; lock aspect ratio; batch | 🖥️ | **MVP** |
| Crop image | Free, fixed ratios, passport presets | 🖥️ | **MVP** |
| **Exam photo & signature maker** | Presets for SSC, UPSC, IBPS/SBI, RRB, NEET, JEE, CUET, state PSCs and PAN/passport: exact px, KB range, DPI, background check, name and date-on-photo, photo+signature joiner. Presets are updated from official notifications | 🖥️ | **MVP** |
| Rotate / flip | Batch | 🖥️ | **MVP** |
| Passport-size photo sheet | Indian (3.5×4.5 cm) and visa sizes; tile on A4/4×6 for printing | 🖥️ | V1 |
| Watermark image | Text or logo; batch | 🖥️ | V1 |
| Basic photo editor | Brightness, contrast, sharpen, filters, text | 🖥️ | V1 |
| Remove background | ML model running in the browser (ONNX/WebGPU); server fallback for weak devices | 🖥️ / ☁️ | V1 |
| Blur faces / regions | Manual and auto face detection | 🖥️ | V1 |
| Upscale image | 2×/4× | ☁️ | V2 |
| Collage / meme maker | Templates | 🖥️ | V2 |
| Remove object / cleanup | Inpainting | ☁️ | V2 |

### 4.3 Converters

| Feature | Description | Processing | Release |
|---|---|---|---|
| JPG/PNG/WebP/HEIC → PDF | Page size, margins, orientation, one file or many | 🖥️ | **MVP** |
| PDF → JPG/PNG | All pages or selected; DPI choice; ZIP download | 🖥️ | **MVP** |
| Image format converter | JPG ↔ PNG ↔ WebP ↔ AVIF; HEIC → JPG | 🖥️ | **MVP** |
| Word → PDF | DOCX | ☁️ (V2: try local) | V1 |
| PDF → Word | DOCX with layout kept; OCR option for scans | ☁️ | V1 |
| Excel ↔ PDF, PPT ↔ PDF | | ☁️ | V1 |
| HTML / URL → PDF | | ☁️ | V2 |
| PDF → text / Markdown | Text extraction | 🖥️ | V1 |
| TXT, EPUB → PDF | | 🖥️ | V2 |

### 4.4 Scanner and OCR

| Feature | Description | Processing | Release |
|---|---|---|---|
| Scan to PDF (camera) | Mobile camera in the browser; edge detection; perspective fix; B/W and enhance filters; multi-page | 🖥️ | **MVP** |
| OCR PDF / image → searchable PDF | Tesseract WASM; English + Hindi | 🖥️ | V1 |
| Indian-language OCR | Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Urdu | 🖥️ (models downloaded on demand) | V1 |
| Image → text (copy) | Quick OCR; copy to clipboard | 🖥️ | V1 |
| High-accuracy OCR | Large or complex scans; tables to Excel | ☁️ | V2 |
| ID-card scan to one page | Front and back of Aadhaar/PAN/licence on one A4 page | 🖥️ | V1 |

### 4.5 AI tools

All AI tools are ☁️, opt-in, and come with a clear notice: "This file will be sent to our server for AI processing and deleted within 1 hour. It is never used for training."

| Feature | Description | Release |
|---|---|---|
| Summarise PDF | Short / detailed / bullet summary; English and Hindi output | V1 |
| Chat with PDF | Ask questions; answers cite page numbers | V2 |
| Translate PDF | English ↔ Indian languages; keeps the layout where possible | V2 |
| Question generator | MCQs or flashcards from notes (students) | V2 |
| Smart rename / sort scans | Suggests file names and groups invoices or receipts | V2 |
| Invoice data extraction | Pulls GSTIN, totals and dates into CSV | V2 |

### 4.6 Platform features (cross-cutting)

| Feature | Release |
|---|---|
| Hindi UI (plus English) | **MVP** |
| PWA install and offline use of local tools | **MVP** |
| Batch processing (multiple files per task) | **MVP** (same limits for everyone, see §7) |
| "Next tool" chaining (result goes straight into the next tool) | **MVP** |
| Share result (Web Share API → WhatsApp, Drive) | **MVP** |
| Saved presets (kept on the device) | V1 |
| More UI languages (Tamil, Bengali, Marathi, Telugu…) | V2 |

---

## 5. Site map: every page

```
/
├── /tools                          All tools (searchable grid)
│   ├── /pdf                        PDF tools hub
│   ├── /image                      Image tools hub
│   ├── /convert                    Converters hub
│   ├── /scan-ocr                   Scanner & OCR hub
│   ├── /ai                         AI tools hub
│   └── /<tool-slug>                One page per tool (e.g. /merge-pdf, /compress-pdf-to-200kb)
├── /exam-photo                     Exam photo & signature hub
│   └── /exam-photo/<exam>          One page per exam preset (e.g. /exam-photo/ssc-chsl)
├── /workflows                      Saved/preset chains (V2)
├── /blog
│   ├── /blog/<slug>
│   └── /blog/category/<cat>
├── /how-it-works                   Privacy / on-device processing explained
├── /about
├── /contact
├── /help (FAQ + guides)
├── /status                         Uptime for server tools
├── /privacy
├── /terms
├── /cookie-policy
├── /grievance                      Grievance officer (IT Rules / DPDP)
└── /404, /500, /offline            Error and offline pages
```

### 5.1 Page requirements

| Page | Purpose | Key elements | Release |
|---|---|---|---|
| **Home** | Get to a tool in one click; build trust | Search bar ("What do you want to do?"); top 8 tools; category tabs; exam photo shortcut; privacy badge + 1-line explainer; trust line ("All tools free. No signup. Files processed in your browser."); speed claim; language switch; testimonials; no pop-ups | MVP |
| **All tools / category hubs** | Discovery and SEO | Filterable grid; 🖥️/☁️ icon per tool; "New" tags | MVP |
| **Tool page** (template) | Do one job | H1 with the task; drop zone above the fold; options panel; process button; result and download; "Next tool" suggestions; short how-to, FAQ and related tools below the fold (SEO); privacy badge | MVP |
| **Exam preset pages** | Capture high-intent exam searches | Preset auto-applied; official specs table with a source link and "last verified" date; disclaimer to check the official notification | MVP |
| **Blog** | SEO and education | How-to guides, exam form guides, Hindi articles; embedded tool CTA | MVP (5 posts), grows |
| **How it works** | Trust | Diagram of local vs server processing; list of server tools; retention policy; open-source library credits | MVP |
| **Help / FAQ** | Reduce support load | Search; per-tool guides; troubleshooting ("form says file too large") | MVP |
| **Contact** | Support | Form + email | MVP |
| **Legal: Privacy, Terms, Cookies, Grievance** | Compliance | DPDP Act 2023-aligned privacy notice (English + Hindi); named grievance officer | MVP |
| **Status** | Transparency for server tools | Uptime, incidents | V1 |
| **404 / 500 / Offline** | Recovery | Search + top tools; offline page lists tools that still work | MVP |

---

## 6. User flow: Compress PDF to target size

The flow is the same for every tool; only the options step changes.

```
[Land on /compress-pdf]
        │
        ▼
1. UPLOAD ──────────────────────────────────────────────────────────
   • Drop zone / "Choose files" / Paste / Google Drive (V1) / camera (mobile)
   • Validate type + size instantly (no upload happens)
   • Show file card: name, pages, current size, thumbnail
   • Error states: wrong type → suggest converter; too big → show the limit
        │
        ▼
2. OPTIONS ─────────────────────────────────────────────────────────
   • Mode: (•) Target size  ( ) Quality preset
   • Target: [100 KB] [200 KB] [500 KB] [1 MB] [Custom ___ KB]
   • Advanced (collapsed): grayscale, image DPI cap, remove metadata
   • Smart default pre-selected (e.g. "Recommended")
   • Privacy note: "Runs on your device"
        │
        ▼
3. PROCESS ─────────────────────────────────────────────────────────
   • Engine (WASM) loads lazily if not cached; progress shown
   • Progress bar with step text ("Optimising images… page 4/12")
   • Cancel button
   • Runs in a Web Worker (UI never freezes)
   • If the target can't be met: show the best result reached + tips
        │
        ▼
4. DOWNLOAD ────────────────────────────────────────────────────────
   • Result card: new size, % saved, "Done in 1.8 s", preview
   • [Download]  [Share → WhatsApp/Drive]  [Compress again with other settings]
   • "Next tool" chips: Protect PDF · Merge PDF · Add page numbers
   • Soft, skippable feedback prompt (never blocks the download)
   • Files are cleared from memory when the tab closes or on "Start over"
```

### 6.1 Flow requirements

| ID | Requirement |
|---|---|
| F-1 | The download must never be blocked by sign-up, an ad interstitial or a captcha. |
| F-2 | Time from page load to drop zone ready: ≤ 1.5 s on 4G. |
| F-3 | The options step has a sensible default; a user can go upload → process in 2 clicks. |
| F-4 | Every error message says what happened and what to do next, in the user's language. |
| F-5 | Server tools show a confirmation ("This file will be uploaded to our servers in India / [region] and deleted within 1 hour") before the upload starts. |
| F-6 | Analytics events per step (`upload_added`, `options_changed`, `process_started`, `process_done`, `download_clicked`, `next_tool_clicked`) with **no file content or file names** sent. |

---

## 7. Usage limits

The limits are the same for every visitor and every tool.

| Limit | Value |
|---|---|
| Max file size | 100 MB per file |
| Max files per job | 20 |
| Max pages | 500 per PDF |

- There is no cap on the number of jobs, and nothing is counted per person.
- When a file is over a limit, the tool says which limit it is and what to do, before any work starts.
- A tool may take fewer files when its job needs it, such as one file at a time. It never goes over these limits.
- In the code, the numbers live only in `web/src/config/limits.ts`. Every tool reads them from there.
- A low-memory phone may fail below these limits. Tools warn when that is likely (§8.1).

---

## 8. Non-functional requirements

### 8.1 File size and capacity

| Item | Requirement |
|---|---|
| Local tools | Limits in §7. Process large files in streams/chunks where possible. Warn before a likely out-of-memory crash, based on device memory. |
| Server tools | The same limits (§7); reject early (before upload) using the client-side size check. |
| Page count | Up to 500 pages per PDF (§7) |
| Batch | ZIP downloads for multi-file results; stream the ZIP so memory isn't doubled |
| Concurrency (server) | Autoscale workers; queue with position shown when busy; first come, first served |

### 8.2 Performance and speed targets

| Metric | Target |
|---|---|
| Largest Contentful Paint (tool pages, mid-range Android, 4G) | ≤ 2.0 s (p75) |
| Interaction to Next Paint | ≤ 200 ms (p75) |
| Cumulative Layout Shift | ≤ 0.1 (no ad-driven layout shifts) |
| Initial JS on tool pages (before the engine loads) | ≤ 200 KB gzip |
| Engine (WASM) load | Lazy; cached by the service worker after first use; ≤ 3 MB per engine |
| Merge 10 PDFs (50 MB total) | ≤ 3 s on a 2022 mid-range Android |
| Compress 10 MB PDF | ≤ 5 s on mid-range Android; ≤ 2 s on a laptop |
| Resize/compress image (12 MP) | ≤ 1 s |
| Server conversion (10-page DOCX → PDF) | ≤ 5 s end-to-end (p90), excluding upload |
| Uptime (server tools, site) | 99.9% monthly |
| Works on slow 3G | Drop zone usable within 5 s |

### 8.3 Privacy and security

| Item | Requirement |
|---|---|
| Default | Local processing. No file bytes leave the device for 🖥️ tools. A CI test checks that no network requests are made during local processing. |
| Server processing | TLS 1.3. Files encrypted at rest. Auto-deleted within **1 hour** (signature files: 15 minutes). Never used for AI training. Never shared with third parties. Data stored in India (preferred) and the region stated on the tool. |
| Logs | No file names or content in logs or analytics. IP addresses truncated. |
| Law | Compliant with India's Digital Personal Data Protection Act 2023 and its Rules: consent notice in English and Hindi, a named grievance officer, data-principal rights (access, correction, erasure), breach notification. GDPR-ready for international users. |
| Analytics and ads | Cookieless or consent-gated analytics. Ads must not get access to file data. Third-party scripts are not loaded on the processing view. A strict CSP. |
| Abuse | Rate limiting and bot detection on server tools only, the same for everyone (no captchas). This protects the service from abuse and is not a usage quota. |
| Certifications | ISO 27001 roadmap (V2) for B2B sales; a public security page and a responsible disclosure email at MVP. |

### 8.4 Accessibility

- Meet **WCAG 2.2 AA** across all pages.
- The drop zone, page organiser, crop and signature tools are fully keyboard-operable, with visible focus and ARIA live regions for progress and results.
- Colour contrast ≥ 4.5:1. The UI must not depend on colour alone (e.g. local/server badges also have text labels).
- Screen-reader tested with NVDA, VoiceOver and TalkBack.
- Respect `prefers-reduced-motion`. Text scales to 200% without breaking the layout.
- Alt text and labels in both English and Hindi.
- Accessibility audit before each release (axe in CI + manual audit each quarter).

### 8.5 Mobile and device support

- Mobile-first, responsive design. Primary test device class: Android 10+, 3–4 GB RAM, Chrome.
- Browsers: last 2 versions of Chrome, Edge, Firefox and Safari (iOS 16+), plus Samsung Internet.
- Installable PWA: offline local tools; share-target (open a PDF from WhatsApp straight into a tool); file handling on desktop.
- Camera scanning on mobile via `getUserMedia`, with a fallback to file input.
- Touch targets ≥ 44 px. Thumb-reachable primary actions on mobile.
- Graceful fallback when WebAssembly SIMD or WebGPU is unavailable (slower path or server option, clearly labelled).

### 8.6 Localisation

- MVP: English + Hindi (UI, tool pages, legal). V2: Tamil, Bengali, Marathi, Telugu, Gujarati, Kannada.
- Indian number and date formats; IST times.

### 8.7 SEO

- One indexable page per tool and per exam preset, server-rendered, with unique copy, an FAQ (with schema) and hreflang for each language.
- Target long-tail Indian queries: "compress pdf to 200kb", "ssc photo resize", "signature 20kb", "jpg to pdf".

### 8.8 Observability and quality

- Real-user monitoring of Core Web Vitals and tool success rate per device class.
- Per-tool error tracking (no file data).
- Automated tests with a golden set of PDFs and images (including encrypted, corrupted, scanned and Devanagari files).

---

## 9. Release plan

| Phase | Timing | Scope |
|---|---|---|
| **MVP** | Month 0–3 | Local PDF core (merge, split, compress + target size, organise, rotate, protect/unlock); image core (compress/resize/crop/convert, exam photo maker); image ↔ PDF; camera scan; Hindi UI; PWA; home, tool, hub, blog, how-it-works, legal pages. |
| **V1** | Month 4–6 | Saved presets on the device; Office converters (server); OCR + Indian languages; sign/fill/watermark/page numbers/crop; remove background; passport photo sheet; AI summary |
| **V2** | Month 7–12 | Workflows, redact, compare, edit text, PDF/A; upscale/cleanup; chat/translate PDF; more languages; native app evaluation |

---

## 10. Risks and open questions

| Risk / question | Mitigation / owner |
|---|---|
| Browser memory limits on low-end phones cause crashes on large files | Device-aware limits; chunked processing; offer the server option |
| Local Office ↔ PDF quality is below server tools | Keep Office conversion on the server until a local engine reaches parity |
| Exam specs change with each notification | Specs stored as data with a "last verified" date; monitoring alerts; user "report wrong spec" button |
| Adobe's free India offer sets price expectations at ₹0 | Every tool is free. Compete on privacy, speed and India-specific tools instead of price |
| The site earns nothing from visitors, and server and AI tools cost money to run | Keep tools local wherever possible; agree a monthly budget before adding a server tool; see the open question on funding |
| **Open:** final product name and domain | Founder |
| **Open:** server region (India-hosted vs EU) and its cost | Engineering |
| **Open:** how running costs are funded, and whether the site shows ads at all | Founder |

---

## Appendix A: Competitor reference (Dec 2026)

| | iLovePDF | Smallpdf | TinyWow |
|---|---|---|---|
| Processing | Server (deleted after 2 h) | Server | Server (deleted after 1 h) |
| Free tier | Per-task file/MB caps | ~2 tasks/day | No stated cap; ads + captchas |
| Entry price | $5/mo yearly, $9 monthly (₹242/mo yearly in India) | ~$9–15/mo | $5.99/mo |
| Image tools | Separate site (iLoveIMG) | Almost none | Yes |
| India-specific tools | No | No | No |

See the companion research doc for sources.
