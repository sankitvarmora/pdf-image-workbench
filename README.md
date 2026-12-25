# pdf-image-workbench

A privacy-first website of PDF and image tools: merge, compress, convert, resize, scan, OCR and more. Tools run in the user's browser when they can, so files stay on the device. The others say so, and delete files within 1 hour. It is free for everyone, with no signup. It is built for India first, with exam photo presets, KB-exact compression and a Hindi UI.

**Status:** all 25 tools are built. Merge, split, compress, organize, protect, sign and edit PDF, PDF to JPG, JPG to PDF, HEIC to JPG, OCR and Extract text (English and Hindi), Remove background, Upscale image, and crop, edit, rotate, resize, compress and watermark images run in the browser. Word, Excel, PowerPoint and HTML to PDF, and PDF to Word use the server.

**Stack:** Next.js, TypeScript, Tailwind CSS, shadcn/ui, Go, Redis (Valkey) and S3-compatible storage. PostgreSQL later.

## Layout

- `web/`: Next.js site
- `api/`: Go service for work a browser can't do well. See [api/README.md](api/README.md)
- `test-files/`: sample files for the tests
- `docs/`: product, architecture and design docs

See [CLAUDE.md](CLAUDE.md) for setup commands and coding rules.

## Docs

- [Product requirements](docs/PRD.md)
- [Technical architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
