<p align="center">
  <img src="public/logo.svg" alt="xnocode Vault" width="84" height="84" />
</p>

<h1 align="center">xnocode — Vault</h1>

<p align="center">
  A minimal, dark-only personal vault written in <strong>Obsidian</strong> and published as a static-first Next.js site — live at <a href="https://xnocode.vercel.app">xnocode.vercel.app</a>.
</p>

---

## How It Works

All notes live flat inside `content/` as plain Markdown files managed in **Obsidian** (no nested note folders, no serial `order` numbers).

When you run `bun run publish` (or `bun run deploy`), `scripts/publish.ts`:

1. Scans `content/` and skips any note marked `visibility: private`.
2. Parses frontmatter, renders Markdown (wikilinks, transclusions, callouts, KaTeX math, Mermaid diagrams, Shiki syntax highlighting, and media embeds).
3. Exports static JSON to `src/data/notes.json` and lazy-loaded per-note payloads to `public/notes/<slug>.json`.
4. Copies embedded assets to `public/content-assets/` and refreshes the Hermes file index.

The website shell (`src/app/page.tsx`) is `force-static` and navigates client-side via `VaultClientRouter` and the History API for instant view switches.

---

## Design & Features

- **Dark-Only Black Notes Aesthetic** — pure `#000000` canvas, monochrome zinc palette, and `Atkinson Hyperlegible Mono` + `JetBrains Mono` typography. Minimal header and footer with no extra sidebars or redundant mobile nav bars.
- **Flat Vault & Minimal Frontmatter** — every note uses 6 core fields:
  ```yaml
  ---
  title: "Note Title"
  author: Ridoy
  visibility: public   # public | private
  type: note           # note | post
  date: 2026-12-26
  tags: []
  ---
  ```
- **Homepage Index & Live Filtering** — year-grouped timeline with **`all` · `posts` · `notes`** tabs (driven by `type: post` / `type: note`), `$ grep -i` filter (press `/` to focus), and `⌘K` / `Ctrl+K` command palette. Tag browsing is disabled in the public UI.
- **Interactive Knowledge Graph** — click the dotted-sphere portrait on the homepage to open the full-screen transparent glass force-directed graph modal (drag, zoom, click any node to open, `×` or `Esc` to close).
- **Photos Gallery & Lightbox** — `/?view=photos` auto-discovers images embedded across published notes, groups them by year in a justified grid, and provides a full-screen lightbox with smooth horizontal touch swipe on mobile, clean captions, and automatic stripping of Obsidian size tokens (`|WxH`).
- **Auto Captions & Obsidian Parity** — note images render clean `<figure>` + `<figcaption>` blocks and click-to-zoom lightboxes even without a blank line after the image in Markdown. Inside Obsidian, the `image-captions` plugin renders italic transparent captions for both local and external (Cloudinary) URLs.
- **Related Notes** — each note page automatically lists incoming backlinks alongside notes sharing the same tags (no `updated` date shown in note headers).
- **Route-Keyed Scroll Restoration** — manual SPA scroll restoration (`history.scrollRestoration = "manual"`) preserves `filterMode`, `query`, `visibleLimit`, and exact scroll position across Back/Forward navigation.
- **Server-Side Site Lock & Countdown** — built-in maintenance lock gate (`src/lib/site-lock.ts` + `src/proxy.ts`) featuring an Apple frosted glass screen (`/locked`), live **`HRS · MIN · SEC`** countdown to automatic unlock (`SITE_UNLOCK_AT`), and password-only admin unlock via `/api/unlock` (`HttpOnly` HMAC-signed cookie).
- **Code Execution** — runnable code blocks execute via `/api/run` (Judge0 CE).
- **PWA & Offline Reading** — installable web app powered by `public/sw.js` (currently `vault-v19`) with offline status indicator.

---

## Site Lock Control

The lock gate is controlled in [`src/lib/site-lock.ts`](src/lib/site-lock.ts):

- `SITE_LOCKED = true` — locks all pages (rewrites to `/locked` with `HTTP 200` for Service Worker compatibility) and returns `401` on `/api/*`, `/notes/*`, and `/content-assets/*` unless unlocked with a valid admin cookie.
- `SITE_LOCKED = false` — reopens the site to everyone immediately on deploy.
- `SITE_UNLOCK_AT` — ISO timestamp with timezone (currently `2027-01-01T00:00:00+06:00`); once reached, `isSiteCurrentlyLocked()` returns `false` automatically without needing another deploy.

Set `ADMIN_PASSWORD` (or `SITE_LOCK_PASSWORD`) and `NEXTAUTH_SECRET` in `.env.local` and Vercel Environment Variables.

---

## Tech Stack

- **Authoring:** [Obsidian](https://obsidian.md) (`content/`) + Templater (`content/Attachments/Templates/Template.md`) + Image Captions plugin
- **Framework:** Next.js 16 (App Router, `src/proxy.ts`), React 19, TypeScript
- **Styling:** Tailwind CSS 4, shadcn/ui, Lucide Icons
- **Runtime & Hosting:** Bun, Vercel (`xnocode.vercel.app`)

---

## Local Setup & Commands

```bash
# Install dependencies
bun install

# Compile public notes from content/ into static JSON
bun run publish

# Watch content/ and auto-republish on save in Obsidian
bun run publish:watch

# Start the local dev server at http://localhost:3000
bun run dev

# Publish, protect private notes, sync Hermes index, commit, and push to Vercel
bun run deploy

# Sync Prisma schema to PostgreSQL (optional DB features)
bun run db:push

# Refresh Hermes codebase file index
bun run hermes:sync

# Regenerate PWA icons from public/logo.svg
bun run scripts/gen-pwa-icons.ts
```

---

## Project Structure

```text
content/                 # Flat Obsidian vault (*.md, assets/, Ink/, Attachments/Templates/)
public/
  notes/                 # Per-note lazy-loaded JSON payloads (generated)
  content-assets/        # Copied media assets (generated)
  portrait.jpg           # Homepage dotted-sphere artwork (opens Graph modal)
  sw.js                  # Service worker (offline cache, vault-v19)
scripts/
  publish.ts             # Compiles public notes into static JSON
  deploy.ts              # Pull -> publish -> protect private notes -> commit -> push
  sync-drafts.ts         # Excludes visibility: private notes from git
  sync-hermes-index.ts   # Updates Hermes file index
  gen-pwa-icons.ts       # Generates manifest/touch icons from public/logo.svg
src/
  proxy.ts               # Server-side site lock gate (Next.js 16 proxy)
  app/
    page.tsx             # force-static SPA shell
    locked/page.tsx      # Frosted glass maintenance lock screen
    globals.css          # Black Notes dark-only design tokens & prose styles
    api/                 # unlock, analytics, run, search, search-index, notes, graph, tags, random, rss, sitemap, settings
  components/vault/      # VaultClientRouter, VaultHome, NoteView, PhotosView, GraphView, LockScreen, VaultLink, CommandPalette
  data/                  # Generated static index (notes.json)
  lib/                   # site-lock.ts, notes.ts, markdown.ts, note-href.ts, analytics.ts, ui-store.ts
```

---

## Environment Variables

| Variable | Purpose |
|---|---|
| `ADMIN_PASSWORD` / `SITE_LOCK_PASSWORD` | Password for unlocking the site lock screen |
| `NEXTAUTH_SECRET` | Secret used to sign the `vault_unlock` HMAC cookie |
| `DATABASE_URL` | PostgreSQL connection string (optional DB mirroring / APIs) |
| `NEXT_PUBLIC_GA_ID` | Google Analytics 4 measurement ID (optional) |
| `GEMINI_API_KEY` / `GROQ_API_KEY` | Optional AI integrations |

---

## License

Private repository — all rights reserved.
