"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type {
  NoteSummary,
  NoteDetail,
  GraphData,
  TagInfo,
  ExplorerNode,
} from "@/lib/notes";
import { NoteView } from "@/components/vault/note-view";
import { NoteLoader, fetchNoteDetail } from "@/components/vault/note-loader";
import { GardenHome } from "@/components/vault/vault-home";
import { PhotosView } from "@/components/vault/photos-view";
import { GraphViewWrapper } from "@/components/vault/graph-view-wrapper";
import { GardenLink } from "@/components/vault/vault-link";
import {
  SearchView,
} from "@/components/vault/views";
import { Sidebar } from "@/components/vault/sidebar";
import { RightSidebar } from "@/components/vault/right-sidebar";
import { MobileSidebar } from "@/components/vault/mobile-sidebar";
import { extractToc, type TocItem } from "@/components/vault/table-of-contents";
import { NoteHoverPopover } from "@/components/vault/note-hover-popover";
import { useUIStore } from "@/lib/ui-store";

export interface GardenAppData {
  notes: NoteSummary[];
  noteDetails: Record<string, NoteDetail>;
  graph: GraphData;
  tags: TagInfo[];
  explorer: ExplorerNode[];
  stats: {
    totalNotes: number;
    totalWords: number;
    totalLinks: number;
    totalTags: number;
    lastUpdated: string | null;
    totalVisitors: number;
  };
  onThisDay: NoteSummary[];
}

interface Props {
  data: GardenAppData;
}

export function GardenClientRouter({ data }: Props) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const querySlug = searchParams.get("p") ?? undefined;
  const tag = searchParams.get("tag") ?? undefined;
  const view = searchParams.get("view") ?? undefined;
  const q = searchParams.get("q") ?? undefined;
  const readerMode = useUIStore((s) => s.readerMode);

  // Resolve active note slug or special routes from clean paths (/photos, /tags, /tag/<name>) or legacy query params
  const cleanPath = pathname?.replace(/\/+$/, "") ?? "";
  const isPhotosPath = cleanPath.toLowerCase() === "/photos";
  const isGraphPath = cleanPath.toLowerCase() === "/graph";
  const isTagsPath = cleanPath.toLowerCase() === "/tags";
  const tagFromPath = useMemo(() => {
    const m = cleanPath.match(/^\/tag\/(.+)$/i);
    if (!m) return undefined;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return m[1];
    }
  }, [cleanPath]);
  const activeTag = tag ?? tagFromPath;
  const p = useMemo(() => {
    if (isPhotosPath || isGraphPath || isTagsPath || tagFromPath) return undefined;
    if (querySlug) return querySlug;
    if (!pathname || pathname === "/") return undefined;
    const raw = decodeURIComponent(pathname.replace(/^\/+|\/+$/g, ""));
    const lower = raw.toLowerCase();
    const matched = data.notes.find(
      (n) =>
        n.path.replace(/\.md$/i, "").toLowerCase() === lower ||
        n.slug.toLowerCase() === lower
    );
    return matched?.slug ?? raw.split("/").pop() ?? undefined;
  }, [querySlug, pathname, data.notes, isPhotosPath, isGraphPath, isTagsPath, tagFromPath]);

  // The #garden-boot script veils the app for direct note/view links until
  // the right view has rendered client-side; lift the veil on first render.
  useEffect(() => {
    document.documentElement.classList.remove("garden-boot");
  }, []);

  // All search/filter operations run in-browser against the pre-loaded data
  const searchResults = useMemo(() => {
    if (!q) return [];
    const query = q.trim().toLowerCase();
    return data.notes
      .filter((n) => {
        const t = n.title.toLowerCase();
        const d = (n.description ?? "").toLowerCase();
        return (
          t.includes(query) ||
          d.includes(query) ||
          n.tags.some((tg) => tg.toLowerCase().includes(query))
        );
      })
      .map((n) => ({
        ...n,
        snippet: n.description?.slice(0, 120) ?? "",
      }))
      .sort((a, b) => {
        const at = a.title.toLowerCase().includes(query) ? 0 : 1;
        const bt = b.title.toLowerCase().includes(query) ? 0 : 1;
        if (at !== bt) return at - bt;
        return b.updatedAt > a.updatedAt ? 1 : -1;
      });
  }, [q, data.notes]);

  const tagNotes = useMemo(() => {
    if (!activeTag) return [];
    const target = activeTag.trim().toLowerCase().replace(/^#/, "");
    return data.notes.filter((n) =>
      n.tags.some((t) => t.toLowerCase() === target)
    );
  }, [activeTag, data.notes]);

  const recentNotes = useMemo(
    () =>
      [...data.notes]
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .slice(0, 6),
    [data.notes]
  );

  // Per-view layout config — exactly matching the original design
  let showExplorer = true;
  let mainWidthClass = "max-w-[1600px]";
  let content: React.ReactNode;

  const isPhotosView = view === "photos" || isPhotosPath;
  const isGraphView = view === "graph" || isGraphPath;

  if (p) {
    const note = data.noteDetails?.[p];
    content = note ? (
      <NoteView note={note} graph={data.graph} allNotes={data.notes} />
    ) : (
      <NoteLoader slug={p} graph={data.graph} allNotes={data.notes} />
    );
    showExplorer = false;
    mainWidthClass = "max-w-[56rem]";
  } else if (isPhotosView) {
    content = <PhotosView notes={data.notes} />;
    showExplorer = false;
    mainWidthClass = "max-w-[96rem]";
  } else if (isGraphView) {
    content = (
      <div className="garden-fade-in section-page">
        <header className="bn-home-head">
          <div className="bn-home-top">
            <GardenLink href="/" className="bn-site-title">
              xnocode
              <span className="bn-cursor" aria-hidden="true">
                ~
              </span>
            </GardenLink>
            <span className="bn-current-path">~/graph</span>
          </div>
          <nav className="bn-home-nav" aria-label="Site">
            <GardenLink href="/">notes</GardenLink>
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

        <div className="bn-section-header">
          <h1>graph</h1>
          <span className="bn-section-path">~/graph</span>
        </div>
        <p className="section-description">
          {data.graph.nodes.length} notes · {data.graph.edges.length} links.
          Drag, scroll to zoom, click any node to open it.
        </p>

        <div className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--bg-1)]">
          <GraphViewWrapper
            nodes={data.graph.nodes}
            edges={data.graph.edges}
            height={640}
          />
        </div>

        <footer className="mt-16 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
          © 2026 xnocode
        </footer>
      </div>
    );
    showExplorer = false;
    mainWidthClass = "max-w-[72rem]";
  } else if (q) {
    content = <SearchView q={q} results={searchResults} />;
    showExplorer = false;
    mainWidthClass = "max-w-[56rem]";
  } else {
    // Home — clean centered Black Notes / ellie.wtf layout (no squeezed sidebars)
    const recent = recentNotes;
    const featured = [...data.notes]
      .sort((a, b) =>
        (b.publishDate ?? b.createdAt).localeCompare(a.publishDate ?? a.createdAt)
      )
      .slice(0, 6);
    content = (
      <GardenHome
        data={{
          allNotes: data.notes,
          recent,
          featured,
          tags: data.tags,
          graph: data.graph,
          onThisDay: data.onThisDay,
          stats: data.stats,
        }}
      />
    );
    showExplorer = false;
    mainWidthClass = "max-w-[56rem]";
  }

  const showRightGraphSidebar = false;
  const [loadedToc, setLoadedToc] = useState<{ slug: string; items: TocItem[] } | null>(null);

  useEffect(() => {
    if (!p || data.noteDetails?.[p]) return;
    let active = true;
    fetchNoteDetail(p)
      .then((note) => {
        if (!active) return;
        setLoadedToc(note ? { slug: p, items: extractToc(note.html) } : null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [p, data.noteDetails]);

  const activeNoteToc = useMemo(() => {
    if (!p) return [];
    if (data.noteDetails?.[p]) return extractToc(data.noteDetails[p].html);
    if (loadedToc?.slug === p) return loadedToc.items;
    return [];
  }, [p, data.noteDetails, loadedToc]);

  return (
    <>
      <MobileSidebar
        tree={data.explorer}
        recentNotes={recentNotes}
        showExplorer={showExplorer}
      />
      <div className="flex flex-1">
        {showExplorer && (
          <aside className="sticky top-0 hidden h-screen w-[280px] flex-shrink-0 border-r border-sidebar-border bg-sidebar lg:block">
            <Sidebar
              tree={data.explorer}
              recentNotes={recentNotes}
            />
          </aside>
        )}
        <main className="min-w-0 flex-1">
          <div className={`mx-auto ${mainWidthClass} px-4 py-6 sm:px-6 lg:py-12`}>
            {content}
          </div>
        </main>
        {showRightGraphSidebar && (
          <RightSidebar
            graph={data.graph}
            currentSlug={p}
            tocItems={activeNoteToc}
            isHome={!p && !view && !tag && !q}
          />
        )}
      </div>
      <NoteHoverPopover />
    </>
  );
}
