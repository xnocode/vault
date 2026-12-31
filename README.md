<p align="center">
  <img src="public/icon-192.png" alt="xnocode" width="72" height="72" />
</p>

<h1 align="center">xnocode</h1>

<p align="center">
  A quiet corner of the internet for notes, essays, photos, and ideas — live at <a href="https://xnocode.vercel.app">xnocode.vercel.app</a>.
</p>

---

> Death takes the traveler, never the road. So I keep my journeys, my quiet notes, and my unfinished answers on this black page, before time erases them.

## What's Inside

- **Posts & Notes** — longer reflections alongside shorter everyday notes written in Obsidian, organized cleanly by year.
- **Photos** — moments and visuals collected across the vault, browsable on desktop and mobile.
- **Search & Command Palette** — fast client-side search (`⌘K`) across all notes, tags, and views.
- **Connections** — interactive knowledge graph, wikilinks, backlinks, and related reading at the bottom of each note.
- **Interactive Code Blocks** — run snippets directly inside notes via `/api/run` (Codapi, Wandbox, and Judge0 fallback).
- **Offline Reading & PWA** — installable app with service worker caching so opened notes remain available offline.
- **RSS & Sitemap** — live feeds at `/api/rss` and `/sitemap.xml`.

## Stack

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · TypeScript · Bun · Vercel

## Local Development

```bash
bun install
bun run publish   # build static note data from content/
bun run dev       # start dev server on http://localhost:3000
```

### Common Commands

| Command | Description |
| --- | --- |
| `bun run publish` | Compile Obsidian markdown from `content/` into static JSON under `src/data/` |
| `bun run scripts/gen-pwa-icons.ts` | Regenerate all PNG favicons and PWA icons from `public/logo.svg` |
| `bun run build` | Generate Prisma client and build the production Next.js app |
| `bun run lint` | Run ESLint |
| `bun run deploy` | Publish notes, commit, and push (triggers Vercel deploy) |

## A Quick Note

Nothing here is meant to be final. Some pieces are finished essays, others are rough thoughts still taking shape — all kept in one calm, dark space without feeds or noise.

## License

Personal project — all rights reserved.
