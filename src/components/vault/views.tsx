"use client";

import { GardenLink } from "./vault-link";
import {
  FileX,
  Search as SearchIcon,
  Sprout,
} from "lucide-react";
import type { NoteSummary, TagInfo } from "@/lib/notes";
import { pathToNoteHref } from "@/lib/note-href";
import { formatDate } from "./note-card";

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
  });
}

function getYear(iso: string | null | undefined): string {
  if (!iso) return "no date";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "no date";
  return String(d.getFullYear());
}

function BlackNotesHeader({
  currentPath,
  active,
}: {
  currentPath: string;
  active: "notes" | "photos" | "tags";
}) {
  return (
    <header className="bn-home-head">
      <div className="bn-home-top">
        <GardenLink href="/" className="bn-site-title">
          xnocode
          <span className="bn-cursor" aria-hidden="true">
            ~
          </span>
        </GardenLink>
        <span className="bn-current-path">{currentPath}</span>
      </div>
      <nav className="bn-home-nav" aria-label="Site">
        <GardenLink
          href="/"
          aria-current={active === "notes" ? "page" : undefined}
        >
          notes
        </GardenLink>
        <GardenLink
          href="/?view=photos"
          aria-current={active === "photos" ? "page" : undefined}
        >
          photos
        </GardenLink>
        <GardenLink
          href="/?view=tags"
          aria-current={active === "tags" ? "page" : undefined}
        >
          tags
        </GardenLink>
        <a
          href="https://github.com/xnocode"
          target="_blank"
          rel="noopener noreferrer"
        >
          github
        </a>
      </nav>
    </header>
  );
}

// ----------------------------------------------------------------------------
// Tags index view — Black Notes (#/tags)
// ----------------------------------------------------------------------------
export function TagsIndexView({ tags }: { tags: TagInfo[] }) {
  const sorted = [...tags].sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag)
  );

  return (
    <div className="garden-fade-in section-page">
      <BlackNotesHeader currentPath="~/tags" active="tags" />

      <div className="bn-section-header">
        <h1>tags</h1>
        <span className="bn-section-path">~/tags</span>
      </div>
      <p className="section-description">Every topic used in an entry.</p>

      {sorted.length > 0 ? (
        <div className="bn-tag-cloud">
          {sorted.map((t) => (
            <GardenLink
              key={t.tag}
              href={`/?tag=${encodeURIComponent(t.tag)}`}
              title={`${t.count} ${t.count === 1 ? "note" : "notes"}`}
            >
              {t.tag}
              <span className="bn-tag-count">{t.count}</span>
            </GardenLink>
          ))}
        </div>
      ) : (
        <p className="empty-note">
          No tags yet. Write them as #tags inside a note, or in its tags field.
        </p>
      )}

      <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
        © 2026 xnocode
      </footer>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Tag view — Black Notes (#/tag/<name>)
// ----------------------------------------------------------------------------
export function TagView({
  tag,
  notes,
  allTags = [],
}: {
  tag: string;
  notes: NoteSummary[];
  allTags?: TagInfo[];
}) {
  const normalized = tag.trim().toLowerCase().replace(/^#/, "");
  const sortedNotes = [...notes].sort((a, b) =>
    (b.publishDate || b.createdAt || b.updatedAt || "").localeCompare(
      a.publishDate || a.createdAt || a.updatedAt || ""
    )
  );

  const groupedByYear = (() => {
    const map = new Map<string, NoteSummary[]>();
    for (const note of sortedNotes) {
      const year = getYear(note.publishDate || note.createdAt || note.updatedAt);
      const list = map.get(year) ?? [];
      list.push(note);
      map.set(year, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  })();

  const others = [...allTags]
    .filter((t) => t.tag.toLowerCase() !== normalized)
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

  return (
    <div className="garden-fade-in section-page">
      <BlackNotesHeader currentPath={`~/tag/${normalized}`} active="tags" />

      <div className="bn-section-header">
        <h1>tag/{normalized}</h1>
        <span className="bn-section-path">~/tag/{normalized}</span>
      </div>

      <div className="section-description">
        <span>
          {sortedNotes.length}{" "}
          {sortedNotes.length === 1 ? "entry tagged" : "entries tagged"} #
          {normalized}.
        </span>
        {others.length > 0 && (
          <>
            {" "}
            <span>Other tags: </span>
            <div className="bn-tag-cloud mt-2">
              {others.map((t) => (
                <GardenLink
                  key={t.tag}
                  href={`/?tag=${encodeURIComponent(t.tag)}`}
                  title={`${t.count} ${t.count === 1 ? "note" : "notes"}`}
                >
                  {t.tag}
                  <span className="bn-tag-count">{t.count}</span>
                </GardenLink>
              ))}
            </div>
          </>
        )}
      </div>

      {groupedByYear.length === 0 ? (
        <p className="empty-note">
          Nothing carries this tag.{" "}
          <GardenLink
            href="/?view=tags"
            className="text-[var(--fg-mid)] underline underline-offset-[3px] hover:text-[var(--fg-strong)]"
          >
            All tags
          </GardenLink>
        </p>
      ) : (
        groupedByYear.map(([year, list]) => (
          <section key={year} className="bn-year">
            <h2>{year}</h2>
            <ul>
              {list.map((n) => {
                const secondaryTag = n.tags.find(
                  (t) => t.toLowerCase() !== normalized
                );
                return (
                  <li key={n.slug}>
                    <time
                      dateTime={
                        n.publishDate || n.createdAt || n.updatedAt || undefined
                      }
                    >
                      {formatShortDate(
                        n.publishDate || n.createdAt || n.updatedAt
                      )}
                    </time>
                    <div className="min-w-0">
                      <GardenLink href={pathToNoteHref(n.path)}>
                        {n.title}
                      </GardenLink>
                      {secondaryTag ? <small>#{secondaryTag}</small> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
        © 2026 xnocode
      </footer>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Search results view (server-side, for ?q= landings)
// ----------------------------------------------------------------------------
export function SearchView({
  q,
  results,
}: {
  q: string;
  results: (NoteSummary & { snippet: string })[];
}) {
  return (
    <div className="garden-fade-in mx-auto max-w-3xl">
      <header className="mb-8 border-b border-border pb-6">
        <h1 className="flex items-center gap-3 font-serif text-2xl font-semibold text-heading">
          <SearchIcon className="h-6 w-6 text-garden" />
          Search
        </h1>
        <p className="mt-2 text-muted-foreground">
          {results.length} {results.length === 1 ? "result" : "results"} for{" "}
          <span className="font-mono text-foreground">{q}</span>
        </p>
      </header>
      {results.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing found. Try the command palette (⌘K) for live search.
        </p>
      ) : (
        <ul className="space-y-3">
          {results.map((r) => (
            <li key={r.slug}>
              <GardenLink
                href={`/?p=${encodeURIComponent(r.slug)}`}
                className="group block rounded-lg border border-border bg-surface/30 p-4 transition-colors hover:border-garden/40"
              >
                <div className="font-medium text-foreground group-hover:text-garden">
                  {r.title}
                </div>
                {r.snippet && (
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                    {r.snippet}
                  </p>
                )}
                <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground/70">
                  {r.publishDate && <span>{formatDate(r.publishDate)}</span>}
                  <span className="font-mono">{r.path}</span>
                </div>
              </GardenLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// Not found
// ----------------------------------------------------------------------------
export function NotFoundView({ slug }: { slug: string }) {
  return (
    <div className="garden-fade-in mx-auto max-w-lg py-16 text-center">
      <FileX className="mx-auto h-12 w-12 text-muted-foreground/40" />
      <h1 className="mt-4 font-serif text-3xl font-semibold text-heading">
        This note hasn&apos;t sprouted
      </h1>
      <p className="mt-3 text-muted-foreground">
        There&apos;s no published note at{" "}
        <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-sm">
          {slug}
        </code>
        . It may be a draft, or the link may be broken.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <GardenLink
          href="/"
          className="inline-flex items-center gap-2 rounded-md bg-garden px-4 py-2 text-sm font-medium text-garden-foreground"
        >
          <Sprout className="h-4 w-4" /> Back to the vault
        </GardenLink>
      </div>
    </div>
  );
}
