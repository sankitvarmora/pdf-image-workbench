# Papertuck (pdf-image-workbench)

## Project summary

A privacy-first website of PDF and image tools, built for India first. Most tools run in the user's browser, so files never leave the device. The Go API is only for work a browser can't do well, plus accounts and billing later. "Papertuck" is a working name.

**Status:** shared layout and reusable components are built. No tool is built yet.

Read before building:

- `docs/PRD.md`: features, releases, limits
- `docs/ARCHITECTURE.md`: engines, licences, API, database, hosting
- `docs/DESIGN.md`: interface source of truth, with images in `docs/designs/`

## Rules

- Always follow `docs/DESIGN.md` and match the images in `docs/designs/`. If they disagree on a token or size, `DESIGN.md` wins.
- One feature per branch. Run lint + build before every commit.
- Update this file when you add a new pattern or command.
- Don't fill in anything listed under "Open decisions" in `DESIGN.md` or `ARCHITECTURE.md`. Ask.

## Stack

- **`/web`**: Next.js (App Router, Turbopack), React, TypeScript strict, Tailwind CSS 4, shadcn/ui, Lucide icons, ESLint, Prettier, Vitest. Needs Node 22.12 or later. Use npm.
- **`/api`**: Go, standard library only so far.

## Folder rules

```
api/                  Go service
  main.go             Entry point: config, server start and shutdown
  internal/httpx/     Router, middleware, shared handlers
  internal/<area>/    One package per area (auth, jobs, billing...)
docs/                 PRD, architecture, design system, design images
web/
  app/                Routes, layouts and global CSS only
  components/ui/      shadcn/ui primitives, restyled with our tokens
  app/[slug]/         "Not ready yet" page for planned tools and unbuilt site pages
  app/dev/components/ Gallery of every component state (development only)
  components/         Shared components made from the primitives
  components/layout/  Header, mega menu, phone menu, footer
  features/<tool>/    One folder per tool (create with the first tool)
  lib/                Helpers with no UI
  lib/tools.ts        The tools registry
  lib/site.ts         Site name and the non-tool pages the layout links to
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
- Self-host fonts, scripts and engines. Never send file names or contents anywhere.

### Tools and shared components

- `lib/tools.ts` is the only list of tools. The navbar, phone menu, footer, home grid, all-tools page and `[slug]` route all read from it. Never list tools anywhere else.
- To ship a tool: add `app/<slug>/page.tsx` and change its `status` from `planned` to `live`. For a site page, add its route and take it out of `sitePages` in `lib/site.ts`.
- Category colors come from `lib/category-classes.ts`, because Tailwind can't find names built from pieces.
- Build tool pages from `FileDropzone`, `FileThumbnail`, `OptionsPanel` (with `Input`, `Select` and `Toggle`), then `ProgressState`, then `DownloadState` in the same place.
- When you add or change a component, show every state in `app/dev/components/gallery.tsx` and check light, dark and 320px wide.
- Icons are functions, so a Server Component can't pass a `Tool` to a Client Component. Pass the slug, or import the registry in the client file.
- Leave `partialPrefetching` off in `next.config.ts`. With it on, unknown addresses return 200 instead of 404.
- The footer says "Your files stay on your device." That must stay true for every live tool. Change the line before shipping a tool that uses a server.

### Go

- Format with `gofmt`. Keep handlers small and in `internal/`.
- Return errors up to `main`. Log with `log/slog`, and never log file names or contents.
- Prefer table-driven tests next to the code.

### Dependencies

- No AGPL anywhere. No GPL or non-commercial licences in browser code. See `docs/ARCHITECTURE.md` section 3.

## Commands

In `/web`:

| Command | Does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Dev server on http://localhost:3000. Component gallery at `/dev/components` |
| `npm run lint` | ESLint, warnings fail |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npx shadcn@latest add <name>` | Add a shadcn/ui component, then restyle it |
| `npm run format` | Prettier, writes changes |
| `npm run format:check` | Prettier, check only |

In `/api`:

| Command | Does |
|---|---|
| `go run .` | API on port 8080 (set `PORT` to change it). Check: `curl localhost:8080/healthz` |
| `go vet ./...` | Lint |
| `go test ./...` | Tests |
| `go build` | Build the `api` binary |

Before every commit:

```bash
(cd web && npm run lint && npm run build) && (cd api && go vet ./... && go build)
```
