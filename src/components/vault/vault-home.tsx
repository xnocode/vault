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
type SearchResultNote = NoteSummary & { snippet?: string };

function isPostNote(n: NoteSummary): boolean {
  if (n.type) return n.type.toLowerCase() === "post";
  return n.tags.some((t) => {
    const lower = t.toLowerCase();
    return lower === "essay" || lower === "post" || lower === "posts";
  });
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedSnippet(snippet: string, term: string) {
  const cleanTerm = term.trim();
  if (!cleanTerm) return snippet;
  const regex = new RegExp(`(${escapeRegExp(cleanTerm)})`, "ig");
  const parts = snippet.split(regex);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={idx}
        className="rounded-[2px] bg-white/15 px-0.5 text-white"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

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

const HOME_STATE_KEY = "vault:home-filters";

const SLASH_COMMANDS = [
  { command: "/search", description: "search inside notes" },
] as const;

interface SavedHomeFilters {
  filterMode: FilterMode;
  query: string;
  visibleLimit: number;
}

function readHomeFilters(): SavedHomeFilters | null {
  try {
    const raw = sessionStorage.getItem(HOME_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedHomeFilters>;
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
  const [query, setQuery] = useState<string>("");
  const [visibleLimit, setVisibleLimit] = useState<number>(20);
  const [contentResults, setContentResults] = useState<SearchResultNote[]>([]);
  const [contentSearching, setContentSearching] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);
  const [cmdMenuDismissed, setCmdMenuDismissed] = useState(false);
  const hydratedFilters = useRef(false);
  const [graphOpen, setGraphOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const graphDialogRef = useRef<HTMLDialogElement>(null);

  // Hydrate saved homepage filters after mount (hydration-safe)
  useEffect(() => {
    const saved = readHomeFilters();
    if (saved) {
      setFilterMode(saved.filterMode);
      setQuery(saved.query);
      setVisibleLimit(saved.visibleLimit);
    }
    hydratedFilters.current = true;
  }, []);

  // Continuously persist homepage filters & expanded list count in sessionStorage
  useEffect(() => {
    if (!hydratedFilters.current) return;
    try {
      const payload: SavedHomeFilters = { filterMode, query, visibleLimit };
      sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }, [filterMode, query, visibleLimit]);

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

  const trimmedQuery = query.trim();
  const isContentSearchCmd = /^\/search(?:\s|$)/i.test(trimmedQuery);
  const contentSearchTerm = isContentSearchCmd
    ? trimmedQuery.replace(/^\/search\s*/i, "").trim()
    : "";

  const matchingCommands = useMemo(() => {
    if (!query.startsWith("/") || /\s/.test(query)) return [];
    const lower = query.toLowerCase();
    return SLASH_COMMANDS.filter((c) => c.command.startsWith(lower));
  }, [query]);

  const showCmdMenu = !cmdMenuDismissed && matchingCommands.length > 0;

  const selectCommand = (command: string) => {
    setQuery(`${command} `);
    setCmdMenuDismissed(false);
    inputRef.current?.focus();
  };

  // Full-text search via /api/search when using `/search <term>`
  useEffect(() => {
    if (!isContentSearchCmd || !contentSearchTerm) {
      setContentResults([]);
      setContentSearching(false);
      setContentError(null);
      return;
    }

    const controller = new AbortController();
    setContentSearching(true);
    setContentError(null);

    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(contentSearchTerm)}`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error(`Search failed (${res.status})`);
          return res.json();
        })
        .then((payload: { results?: SearchResultNote[] }) => {
          setContentResults(Array.isArray(payload?.results) ? payload.results : []);
          setContentSearching(false);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setContentResults([]);
          setContentSearching(false);
          setContentError("Could not search note content right now.");
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isContentSearchCmd, contentSearchTerm]);

  const topTags = useMemo(
    () => [...tags].sort((a, b) => b.count - a.count).slice(0, 18),
    [tags]
  );

  const sourceList = useMemo(() => {
    const list = allNotes && allNotes.length > 0 ? allNotes : recent;
    if (filterMode === "posts") {
      return list.filter(isPostNote);
    }
    if (filterMode === "notes") {
      return list.filter((n) => !isPostNote(n));
    }
    return list;
  }, [filterMode, allNotes, recent]);

  const filteredNotes = useMemo<SearchResultNote[]>(() => {
    if (isContentSearchCmd) {
      if (!contentSearchTerm) return [];
      if (filterMode === "posts") return contentResults.filter(isPostNote);
      if (filterMode === "notes") return contentResults.filter((n) => !isPostNote(n));
      return contentResults;
    }
    const q = trimmedQuery.toLowerCase();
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
  }, [isContentSearchCmd, contentSearchTerm, contentResults, sourceList, trimmedQuery, filterMode]);

  const isSearching = isContentSearchCmd || trimmedQuery.length > 0;
  const displayedNotes = useMemo(() => {
    if (isSearching || filterMode !== "all") return filteredNotes;
    return filteredNotes.slice(0, visibleLimit);
  }, [filteredNotes, isSearching, filterMode, visibleLimit]);

  const remainingCount = filteredNotes.length - displayedNotes.length;

  const groupedByYear = useMemo(() => {
    const map = new Map<string, SearchResultNote[]>();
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
            <div className="relative min-w-[8rem] max-w-[24rem] flex-1">
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCmdMenuDismissed(false);
                }}
                onKeyDown={(e) => {
                  if (!showCmdMenu) return;
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setCmdMenuDismissed(true);
                  } else if (e.key === "Enter" || e.key === "Tab") {
                    e.preventDefault();
                    selectCommand(matchingCommands[0].command);
                  }
                }}
                placeholder="type to filter"
                aria-label="Filter notes"
                aria-expanded={showCmdMenu}
                aria-autocomplete="list"
                autoComplete="off"
                className="w-full"
              />
              {showCmdMenu && (
                <ul
                  role="listbox"
                  aria-label="Commands"
                  className="absolute left-0 right-0 top-[calc(100%+0.35rem)] z-20 m-0 list-none overflow-hidden rounded-[0.375rem] border border-[var(--line)] bg-[var(--bg-1)] p-1 shadow-lg"
                >
                  {matchingCommands.map((cmd) => (
                    <li key={cmd.command} role="option" aria-selected="true">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectCommand(cmd.command)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-[0.25rem] px-2.5 py-1.5 text-left font-mono text-[0.82rem] transition-colors hover:bg-white/10"
                      >
                        <span className="text-[var(--fg-strong)]">{cmd.command}</span>
                        <span className="text-[0.75rem] text-[var(--fg-faint)]">
                          {cmd.description}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <span className="bn-count">
              {isContentSearchCmd ? (
                !contentSearchTerm ? (
                  "command"
                ) : contentSearching ? (
                  "searching…"
                ) : (
                  <>
                    {filteredNotes.length}{" "}
                    {filteredNotes.length === 1 ? "match" : "matches"}
                  </>
                )
              ) : (
                <>
                  {filteredNotes.length}{" "}
                  {filteredNotes.length === 1 ? "entry" : "entries"}
                </>
              )}
            </span>
          </div>

          {isContentSearchCmd && !contentSearchTerm ? (
            <p className="mt-8 text-sm text-[var(--fg-dim)]">
              Type a word after /search to search inside notes.
            </p>
          ) : isContentSearchCmd && contentError ? (
            <p className="mt-8 text-sm text-[var(--fg-dim)]">{contentError}</p>
          ) : isContentSearchCmd && contentSearching && filteredNotes.length === 0 ? (
            <p className="mt-8 text-sm text-[var(--fg-dim)]">
              Searching inside notes for &ldquo;{contentSearchTerm}&rdquo;…
            </p>
          ) : groupedByYear.length === 0 ? (
            <p className="mt-8 text-sm text-[var(--fg-dim)]">
              {isContentSearchCmd
                ? `No matching text for “${contentSearchTerm}”.`
                : `No matching notes for “${query}”.`}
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
                          <VaultLink href={pathToNoteHref(n.path)}>
                            {n.title}
                          </VaultLink>
                          {isContentSearchCmd && n.snippet && (
                            <p className="mt-1 font-mono text-[0.76rem] leading-relaxed text-[var(--fg-dim)] break-words">
                              {renderHighlightedSnippet(n.snippet, contentSearchTerm)}
                            </p>
                          )}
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
