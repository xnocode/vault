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
  const [portraitOpen, setPortraitOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const portraitDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = portraitDialogRef.current;
    if (!dlg) return;
    if (portraitOpen) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [portraitOpen]);

  useEffect(() => {
    if (!portraitOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setPortraitOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [portraitOpen]);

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
          <a href="#tags-block">tags</a>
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
              onClick={() => setPortraitOpen(true)}
              className="zoomable h-20 w-20 flex-shrink-0 rounded-[0.25rem] object-cover cursor-zoom-in transition-opacity hover:opacity-90 lg:hidden"
            />
            <p className="bn-bio !mb-0">
              A black page for notes, essays and ideas — written in Obsidian,
              compiled to static JSON, and published with a single command.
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

        {/* ---------- Side column (portrait + # tags) ---------- */}
        <aside className="bn-side-col">
          <img
            src="/portrait.jpg"
            alt="A sphere of dots, lit from the upper left."
            onClick={() => setPortraitOpen(true)}
            className="zoomable hidden lg:block mb-6 h-auto w-full rounded-[0.25rem] cursor-zoom-in transition-opacity hover:opacity-90"
          />

          {topTags.length > 0 && (
            <div id="tags-block" className="bn-side-block scroll-mt-8">
              <div className="bn-section-header">
                <h2>tags</h2>
                <span className="bn-section-path">~/tags</span>
              </div>
              <div className="bn-tag-cloud">
                {topTags.map((t) => (
                  <GardenLink
                    key={t.tag}
                    href={`/?tag=${encodeURIComponent(t.tag)}`}
                    title={`${t.count} ${t.count === 1 ? "note" : "notes"}`}
                  >
                    #{t.tag}
                    <span className="bn-tag-count">{t.count}</span>
                  </GardenLink>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ---------- Footer ---------- */}
      <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
        © 2026 xnocode
      </footer>

      {/* ---------- Portrait Lightbox ---------- */}
      <dialog
        ref={portraitDialogRef}
        className="lightbox has-caption"
        aria-label="Image viewer"
        onClick={(e) => {
          if (e.target === portraitDialogRef.current) setPortraitOpen(false);
        }}
        onCancel={(e) => {
          e.preventDefault();
          setPortraitOpen(false);
        }}
      >
        {portraitOpen && (
          <>
            <img
              src="/portrait.jpg"
              alt="A constellation of notes, lit in the dark."
            />
            <button
              type="button"
              className="lightbox-close"
              aria-label="Close (Escape)"
              onClick={() => setPortraitOpen(false)}
            >
              ×
            </button>
            <div className="lightbox-caption">
              <span className="lightbox-text">
                A constellation of notes, lit in the dark.
              </span>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
