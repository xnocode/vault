"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X, Github } from "lucide-react";
import { useRecordVisit } from "./reading-history";
import { Explorer } from "./explorer";
import { GardenLink, navigate } from "./vault-link";
import { VaultMark } from "./vault-mark";
import { pathToNoteHref } from "@/lib/note-href";
import { HighlightMatch, useNoteSearch } from "./command-palette";
import type { ExplorerNode, NoteSummary } from "@/lib/notes";

/**
 * Obsidian Publish-style full-height left sidebar:
 * Logo -> Pill theme toggle -> Search bar -> File Explorer -> Footer GitHub link.
 */
export function Sidebar({
  tree,
}: {
  tree: ExplorerNode[];
  recentNotes?: NoteSummary[];
}) {
  const sp = useSearchParams();
  const currentSlug = sp.get("p");

  // Obsidian Publish-style inline search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const { results, loading } = useNoteSearch(searchQuery, searchFocused || !!searchQuery.trim());
  const showDropdown = searchFocused && searchQuery.trim().length > 0;
  const hasNoResults = showDropdown && !loading && results.length === 0;
  const clampedIdx = Math.min(activeIdx, Math.max(0, results.length - 1));

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const openSearchResult = (notePath: string) => {
    setSearchFocused(false);
    setSearchQuery("");
    navigate(pathToNoteHref(notePath));
  };

  useRecordVisit(currentSlug, currentSlug);

  return (
    <>
      <div className="flex h-full flex-col bg-sidebar">
        {/* Site title — Black Notes lockup */}
        <div className="px-4 pt-6 pb-3">
          <GardenLink
            href="/"
            className="group inline-flex items-center gap-2.5 font-mono text-[15px] font-bold leading-none tracking-tight text-heading transition-opacity hover:opacity-85"
          >
            <VaultMark className="h-[20px] w-[20px] flex-shrink-0 border border-border" />
            <span>
              xnocode<span className="bn-cursor" aria-hidden="true">~</span>
            </span>
          </GardenLink>
          <p className="mt-2 font-mono text-[11px] text-[var(--fg-dim)]">
            ~/vault
          </p>
        </div>

        {/* Inline search — flat hairline field */}
        <div ref={searchBoxRef} className="relative px-4 pb-3">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground/70" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveIdx(0);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIdx((i) => Math.min(i + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIdx((i) => Math.max(i - 1, 0));
                } else if (e.key === "Enter" && results[clampedIdx]) {
                  e.preventDefault();
                  openSearchResult(results[clampedIdx].path);
                } else if (e.key === "Escape") {
                  setSearchFocused(false);
                  setSearchQuery("");
                }
              }}
              placeholder="search…"
              aria-label="Search notes"
              className={`h-8 w-full rounded-md border bg-[var(--bg-1)] pl-7 pr-7 font-mono text-[12px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-[var(--fg-mid)] ${
                hasNoResults ? "border-destructive/50" : "border-border"
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveIdx(0);
                }}
                aria-label="Clear search"
                className="absolute right-2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {showDropdown && (
            <div className="popover-card absolute left-4 right-4 top-full z-50 mt-1 max-h-[60vh] overflow-y-auto border border-border bg-popover p-1.5">
              {loading ? (
                <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                  Searching…
                </div>
              ) : results.length === 0 ? (
                <div className="px-3 py-3 text-center text-xs text-muted-foreground">
                  No results found.
                </div>
              ) : (
                results.map((r, i) => (
                  <button
                    key={r.slug}
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => openSearchResult(r.path)}
                    className={`flex w-full flex-col border-l-2 px-3 py-1.5 text-left transition-colors ${
                      i === clampedIdx
                        ? "border-garden bg-accent text-foreground"
                        : "border-transparent text-foreground/90 hover:bg-accent/60"
                    }`}
                  >
                    <span className="truncate text-[13px] font-medium">
                      <HighlightMatch text={r.title} query={searchQuery} />
                    </span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {r.path.replace(/\.md$/, "")}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Navigation tree */}
        <div className="border-b border-sidebar-border px-4 pb-2.5 flex items-center gap-4 font-mono text-[12px]">
          <GardenLink
            href="/"
            className="text-[var(--fg-dim)] transition-colors hover:text-[var(--fg-strong)]"
          >
            notes
          </GardenLink>
          <GardenLink
            href="/?view=photos"
            className="text-[var(--fg-dim)] transition-colors hover:text-[var(--fg-strong)]"
          >
            photos
          </GardenLink>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <Explorer tree={tree} />
        </div>

        {/* Bottom GitHub link */}
        <div className="border-t border-sidebar-border px-4 py-2.5">
          <a
            href="https://github.com/xnocode"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-garden transition-colors"
          >
            <Github className="h-3.5 w-3.5" />
            <span>GitHub</span>
          </a>
        </div>
      </div>
    </>
  );
}
