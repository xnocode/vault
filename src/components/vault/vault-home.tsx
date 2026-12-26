/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { VaultLink } from "./vault-link";
import { GraphViewWrapper } from "./graph-view-wrapper";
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

type FilterMode = "all" | "posts" | "notes";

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

const HOME_STATE_KEY = "vault:home-state";

interface SavedHomeState {
  filterMode: FilterMode;
  query: string;
  visibleLimit: number;
  scrollY: number;
}

function readHomeState(): SavedHomeState | null {
  try {
    const raw = sessionStorage.getItem(HOME_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedHomeState>;
    const filterMode: FilterMode =
      parsed.filterMode === "posts" || parsed.filterMode === "notes"
        ? parsed.filterMode
        : "all";
    return {
      filterMode,
      query: typeof parsed.query === "string" ? parsed.query : "",
      visibleLimit:
        typeof parsed.visibleLimit === "number" && parsed.visibleLimit >= 20
          ? parsed.visibleLimit
          : 20,
      scrollY:
        typeof parsed.scrollY === "number" && parsed.scrollY >= 0
          ? parsed.scrollY
          : 0,
    };
  } catch {
    return null;
  }
}

/** Black Notes inspired homepage: monochrome, blinking cursor, two-column editorial index. */
export function VaultHome({ data }: { data: HomeData }) {
  const { allNotes, recent, featured, tags, graph, stats } = data;
  const [views, setViews] = useState<number>(stats.totalVisitors);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [query, setQuery] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(20);
  const [graphOpen, setGraphOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const graphDialogRef = useRef<HTMLDialogElement>(null);
  const pendingScrollY = useRef<number | null>(null);
  const [restoreTick, setRestoreTick] = useState(0);

  // Restore saved filter, query, visible limit, and scroll position on return
  useEffect(() => {
    const saved = readHomeState();
    if (!saved) return;
    setFilterMode(saved.filterMode);
    setQuery(saved.query);
    setVisibleLimit(saved.visibleLimit);
    pendingScrollY.current = saved.scrollY;
    setRestoreTick((t) => t + 1);
    try {
      sessionStorage.removeItem(HOME_STATE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (pendingScrollY.current === null) return;
    const targetY = pendingScrollY.current;
    pendingScrollY.current = null;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: "instant" as ScrollBehavior });
      });
    });
  }, [restoreTick, filterMode, query, visibleLimit]);

  const saveHomeState = () => {
    try {
      const payload: SavedHomeState = {
        filterMode,
        query,
        visibleLimit,
        scrollY: window.scrollY,
      };
      sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const dlg = graphDialogRef.current;
    if (!dlg) return;
    if (graphOpen) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [graphOpen]);

  useEffect(() => {
    if (!graphOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setGraphOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [graphOpen]);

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
    const list = allNotes && allNotes.length > 0 ? allNotes : recent;
    const isPost = (n: NoteSummary) => {
      if (n.type) return n.type.toLowerCase() === "post";
      return n.tags.some((t) => {
        const lower = t.toLowerCase();
        return lower === "essay" || lower === "post" || lower === "posts";
      });
    };
    if (filterMode === "posts") {
      return list.filter(isPost);
    }
    if (filterMode === "notes") {
      return list.filter((n) => !isPost(n));
    }
    return list;
  }, [filterMode, allNotes, recent]);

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
    <div className="vault-fade-in mx-auto w-full">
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
          <VaultLink href="/" aria-current="page">
            notes
          </VaultLink>
          <VaultLink href="/?view=photos">photos</VaultLink>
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
              alt="Knowledge graph preview — click to open."
              title="Open knowledge graph"
              onClick={() => setGraphOpen(true)}
              className="h-20 w-20 flex-shrink-0 rounded-[0.25rem] object-cover cursor-pointer transition-opacity hover:opacity-85 lg:hidden"
            />
            <p className="bn-bio !mb-0">
              Death takes the traveler, never the road. So I keep my journeys,
              my quiet notes, and my unfinished answers on this black page,
              before time erases them.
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
            {(["all", "posts", "notes"] as FilterMode[]).map((mode) => (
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
                    {notes.map((n) => (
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
                          <VaultLink
                            href={pathToNoteHref(n.path)}
                            onClick={saveHomeState}
                          >
                            {n.title}
                          </VaultLink>
                        </div>
                      </li>
                    ))}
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

        {/* ---------- Side column (portrait → click to open interactive graph) ---------- */}
        <aside className="bn-side-col hidden lg:block">
          <img
            src="/portrait.jpg"
            alt="Knowledge graph preview — click to open."
            title="Open knowledge graph"
            onClick={() => setGraphOpen(true)}
            className="h-auto w-full rounded-[0.25rem] cursor-pointer transition-opacity hover:opacity-85"
          />
        </aside>
      </div>

      {/* ---------- Footer ---------- */}
      <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
        © 2026 xnocode
      </footer>

      {/* ---------- Interactive Graph Modal (borderless transparent glass) ---------- */}
      <dialog
        ref={graphDialogRef}
        aria-label="Knowledge graph"
        onClick={(e) => {
          if (e.target === graphDialogRef.current) setGraphOpen(false);
        }}
        onCancel={(e) => {
          e.preventDefault();
          setGraphOpen(false);
        }}
        className="m-0 h-screen w-screen max-h-none max-w-none border-none bg-black/85 p-0 text-[var(--fg)] backdrop-blur-md backdrop:bg-black/40"
      >
        {graphOpen && (
          <div className="relative flex h-full w-full items-center justify-center">
            <button
              type="button"
              onClick={() => setGraphOpen(false)}
              aria-label="Close graph"
              className="fixed top-4 right-5 z-20 cursor-pointer border-none bg-transparent p-2 font-mono text-3xl leading-none text-white/70 transition-colors hover:text-white"
            >
              ×
            </button>
            <div className="h-full w-full">
              <GraphViewWrapper
                nodes={graph.nodes}
                edges={graph.edges}
                height={typeof window !== "undefined" ? window.innerHeight : 720}
                className="!border-0 !bg-transparent !rounded-none"
              />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
