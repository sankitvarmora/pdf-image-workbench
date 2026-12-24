# pdf-image-workbench

A privacy-first website of PDF and image tools: merge, compress, convert, resize, scan, OCR and more. Most tools run in the user's browser, so files never leave the device. It is free for everyone, with no signup. It is built for India first, with exam photo presets, KB-exact compression and a Hindi UI.

**Status:** the site's layout, home page and first tool, Merge PDF, are built. Merge PDF runs in the browser. The API can process files in jobs, but the site doesn't use it yet.

**Stack:** Next.js, TypeScript, Tailwind CSS, shadcn/ui, Go, Redis (Valkey) and S3-compatible storage. PostgreSQL later.

## Layout

- `web/`: Next.js site
- `api/`: Go service for work a browser can't do well. See [api/README.md](api/README.md)
- `docs/`: product, architecture and design docs

See [CLAUDE.md](CLAUDE.md) for setup commands and coding rules.

## Docs

- [Product requirements](docs/PRD.md)
- [Technical architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
