/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GardenLink } from "./vault-link";
import { pathToNoteHref } from "@/lib/note-href";
import type { NoteSummary, TagInfo, GraphData } from "@/lib/notes";

interface HomeData {
  allNotes?: NoteSummary[];
  recent: NoteSummary[];
  featured: NoteSummary[];
  tags: TagInfo[];
  graph: GraphData;
  onThisDay: NoteSummary[];
  stats: {
    totalNotes: number;
    totalWords: number;
    totalLinks: number;
    totalTags: number;
    lastUpdated: string | null;
    totalVisitors: number;
  };
}

type FilterMode = "all" | "featured" | "recent";

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
  });
}

function formatStamp(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

function getYear(iso: string | null): string {
  if (!iso) return "notes";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "notes";
  return String(d.getFullYear());
}

/** Black Notes inspired homepage: monochrome, blinking cursor, two-column editorial index. */
export function GardenHome({ data }: { data: HomeData }) {
  const { allNotes, recent, featured, tags, stats } = data;
  const [views, setViews] = useState<number>(stats.totalVisitors);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(20);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/analytics")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && typeof d?.totalVisitors === "number" && d.totalVisitors > 0) {
          setViews(d.totalVisitors);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Press `/` anywhere on the homepage (outside inputs) to jump to filter box
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) {
        return;
      }
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const topTags = useMemo(
    () => [...tags].sort((a, b) => b.count - a.count).slice(0, 18),
    [tags]
  );

  const sourceList = useMemo(() => {
    if (filterMode === "featured") return featured;
    if (filterMode === "recent") return recent;
    return allNotes && allNotes.length > 0 ? allNotes : recent;
  }, [filterMode, allNotes, featured, recent]);

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...sourceList].sort((a, b) =>
      (b.publishDate || b.createdAt || b.updatedAt || "").localeCompare(
        a.publishDate || a.createdAt || a.updatedAt || ""
      )
    );
    if (!q) return sorted;
    return sorted.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        (n.description ?? "").toLowerCase().includes(q) ||
        n.path.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [sourceList, query]);

  const isSearching = query.trim().length > 0;
  const displayedNotes = useMemo(() => {
    if (isSearching || filterMode !== "all") return filteredNotes;
    return filteredNotes.slice(0, visibleLimit);
  }, [filteredNotes, isSearching, filterMode, visibleLimit]);

  const remainingCount = filteredNotes.length - displayedNotes.length;

  const groupedByYear = useMemo(() => {
    const map = new Map<string, NoteSummary[]>();
    for (const note of displayedNotes) {
      const year = getYear(note.publishDate || note.createdAt || note.updatedAt);
      const list = map.get(year) ?? [];
      list.push(note);
      map.set(year, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [displayedNotes]);

  const updated = formatStamp(stats.lastUpdated);

  return (
    <div className="garden-fade-in mx-auto w-full">
      {/* ---------- Black Notes header ---------- */}
      <header className="bn-home-head">
        <div className="bn-home-top">
          <h1 className="bn-site-title">
            xnocode
            <span className="bn-cursor" aria-hidden="true">
              ~
            </span>
          </h1>
          <span className="bn-current-path">~</span>
        </div>
        <nav className="bn-home-nav" aria-label="Home sections">
          <GardenLink href="/" aria-current="page">
            notes
          </GardenLink>
          <GardenLink href="/?view=photos">photos</GardenLink>
          <a
            href="https://github.com/xnocode"
            target="_blank"
            rel="noopener noreferrer"
          >
            github
          </a>
        </nav>
      </header>

      {/* ---------- Two-column editorial layout (exact black-notes.html#/) ---------- */}
      <div className="bn-homepage">
        <div className="bn-main-col">
          {/* Bio at top of main column (with compact portrait beside it on mobile) */}
          <div className="flex items-start gap-4 mb-3">
            <img
              src="/portrait.jpg"
              alt="A sphere of dots, lit from the upper left."
              draggable={false}
              className="pointer-events-none select-none h-20 w-20 flex-shrink-0 rounded-[0.25rem] object-cover lg:hidden"
            />
            <p className="bn-bio !mb-0">
              A quiet notebook for essays, experiments, and ideas I&apos;m still
              figuring out.
            </p>
          </div>

          {/* # now / ~/now */}
          <div className="mb-8 mt-6">
            <div className="bn-section-header">
              <h2>now</h2>
              <span className="bn-section-path">~/now</span>
            </div>
            <ul className="bn-now-list">
              <li>
                <span className="bn-now-label">vault</span>
                {stats.totalNotes} notes · {stats.totalWords.toLocaleString()} words
              </li>
              <li>
                <span className="bn-now-label">graph</span>
                {stats.totalLinks.toLocaleString()} links · {stats.totalTags} tags
              </li>
              {views > 0 && (
                <li>
                  <span className="bn-now-label">views</span>
                  {views.toLocaleString()}
                </li>
              )}
              {updated && (
                <li>
                  <span className="bn-now-label">updated</span>
                  {updated}
                </li>
              )}
            </ul>
          </div>

          <div className="bn-filters" role="tablist" aria-label="Filter notes">
            {(["all", "featured", "recent"] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={filterMode === mode}
                aria-pressed={filterMode === mode}
                onClick={() => setFilterMode(mode)}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="bn-index-tools">
            <span className="bn-prompt" aria-hidden="true">
              $ grep -i
            </span>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="type to filter"
              aria-label="Filter notes"
              autoComplete="off"
            />
            <span className="bn-count">
              {filteredNotes.length}{" "}
              {filteredNotes.length === 1 ? "entry" : "entries"}
            </span>
          </div>

          {groupedByYear.length === 0 ? (
            <p className="mt-8 text-sm text-[var(--fg-dim)]">
              No matching notes for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <>
              {groupedByYear.map(([year, notes]) => (
                <section key={year} className="bn-year">
                  <h2>{year}</h2>
                  <ul>
                    {notes.map((n) => {
                      const primaryTag = n.tags[0];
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
                            {primaryTag ? <small>#{primaryTag}</small> : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}

              {remainingCount > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-5 font-mono text-[0.8rem]">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 20)}
                    className="note-action"
                  >
                    show {Math.min(20, remainingCount)} more
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredNotes.length)}
                    className="note-action"
                  >
                    show all ({filteredNotes.length})
                  </button>
                </div>
              )}

              {!isSearching && filterMode === "all" && filteredNotes.length > 20 && remainingCount === 0 && (
                <div className="mt-4 font-mono text-[0.8rem]">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(20)}
                    className="note-action"
                  >
                    show less
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* ---------- Side column (unified mini Linux terminal with portrait inside on desktop) ---------- */}
        <aside className="bn-side-col hidden lg:block lg:sticky lg:top-10 lg:self-start">
          <div className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--bg-1)] font-mono text-[0.73rem] leading-[1.55]">
            {/* Window title bar */}
            <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--bg-2)]/60 px-3 py-1.5">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full bg-[var(--fg-ghost)]" />
                <span className="h-2 w-2 rounded-full bg-[var(--fg-ghost)]" />
                <span className="h-2 w-2 rounded-full bg-[var(--fg-ghost)]" />
              </div>
              <span className="text-[0.68rem] text-[var(--fg-dim)]">
                xnocode@vault:~
              </span>
            </div>

            {/* Terminal body */}
            <div className="p-3.5 text-[var(--fg-mid)]">
              <div className="mb-3 text-[var(--fg-dim)]">
                <span className="text-[var(--fg-strong)]">$</span> fastfetch
              </div>

              {/* Portrait rendered inside the terminal window */}
              <div className="mb-3 overflow-hidden rounded border border-[var(--line)]/70 bg-black p-2">
                <img
                  src="/portrait.jpg"
                  alt="A sphere of dots, lit from the upper left."
                  draggable={false}
                  className="pointer-events-none select-none mx-auto block h-auto w-full rounded-[0.25rem]"
                />
              </div>

              {/* System info readout */}
              <dl className="space-y-1 text-[0.72rem]">
                <div className="flex justify-between gap-2 border-b border-[var(--line)]/60 pb-1 text-[var(--fg-strong)]">
                  <dt className="truncate">xnocode@vault</dt>
                  <dd className="text-[var(--fg-dim)]">online</dd>
                </div>
                <div className="flex justify-between gap-2 pt-0.5">
                  <dt className="text-[var(--fg-dim)]">notes</dt>
                  <dd className="text-[var(--fg)]">{stats.totalNotes}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--fg-dim)]">words</dt>
                  <dd className="text-[var(--fg)]">
                    {stats.totalWords.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--fg-dim)]">links</dt>
                  <dd className="text-[var(--fg)]">
                    {stats.totalLinks.toLocaleString()}
                  </dd>
                </div>
                {updated && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--fg-dim)]">sync</dt>
                    <dd className="truncate text-[var(--fg)]">{updated}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <dt className="text-[var(--fg-dim)]">theme</dt>
                  <dd className="text-[var(--fg)]">black-notes</dd>
                </div>
              </dl>

              {/* Palette swatches */}
              <div className="mt-3 flex items-center gap-1" aria-hidden="true">
                <span className="h-2 flex-1 bg-[#fafafa]" />
                <span className="h-2 flex-1 bg-[#d4d4d8]" />
                <span className="h-2 flex-1 bg-[#a1a1aa]" />
                <span className="h-2 flex-1 bg-[#71717a]" />
                <span className="h-2 flex-1 bg-[#52525b]" />
                <span className="h-2 flex-1 bg-[#262626]" />
              </div>

              {/* Prompt with blinking block cursor */}
              <div className="mt-3 border-t border-[var(--line)] pt-2 text-[0.7rem] text-[var(--fg-dim)]">
                <span className="text-[var(--fg-mid)]">guest@vault</span>
                <span>:~$</span>
                <span className="bn-term-cursor" aria-hidden="true" />
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* ---------- Footer ---------- */}
      <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
        © 2026 xnocode
      </footer>
    </div>
  );
}
