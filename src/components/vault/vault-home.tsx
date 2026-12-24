/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useState } from "react";
import { GardenLink } from "./vault-link";
import { pathToNoteHref } from "@/lib/note-href";
import type { NoteSummary, TagInfo, GraphData } from "@/lib/notes";

interface HomeData {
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

function formatShortDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function GardenHome({ data }: { data: HomeData }) {
  const { recent, featured, stats } = data;
  const [views, setViews] = useState<number>(stats.totalVisitors);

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

  return (
    <div className="garden-fade-in garden-prose max-w-[72ch]">
      {/* Terminal-inspired header (ellie.wtf style) */}
      <div className="not-prose mb-5 flex items-baseline justify-between gap-4 border-b border-border/60 pb-3">
        <h1 className="font-mono text-2xl font-bold tracking-tight text-heading sm:text-[28px]">
          xnocode
          <span className="terminal-cursor ml-0.5 font-normal text-garden">█</span>
        </h1>
        <span className="font-mono text-xs text-muted-foreground">~/vault</span>
      </div>

      {/* Bio */}
      <p className="text-muted-foreground">
        Personal knowledge vault &amp; digital notes grown in Obsidian — exploring{" "}
        <span className="text-foreground">Python</span>,{" "}
        <span className="text-foreground">AI/ML</span>, and{" "}
        <span className="text-foreground">ideas worth remembering</span>.
      </p>

      {/* # now */}
      <section id="now" className="scroll-mt-10">
        <div className="not-prose mt-7 mb-3 flex items-baseline justify-between">
          <h2 className="font-mono text-base font-semibold text-heading">
            <span className="mr-1.5 font-normal text-muted-foreground/60">#</span>
            now
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground/60">~/now</span>
        </div>
        <ul className="not-prose space-y-1.5 text-[14px]">
          <li className="border-l-2 border-border pl-3 py-0.5 transition-colors hover:border-garden">
            <span className="font-mono text-xs text-muted-foreground">building → </span>
            <GardenLink href="/about" className="text-foreground underline decoration-border underline-offset-4 hover:text-garden hover:decoration-garden">
              xnocode
            </GardenLink>
          </li>
          <li className="border-l-2 border-border pl-3 py-0.5 transition-colors hover:border-garden">
            <span className="font-mono text-xs text-muted-foreground">learning → </span>
            <span className="text-foreground">Python &amp; AI/ML</span>
          </li>
          <li className="border-l-2 border-border pl-3 py-0.5 transition-colors hover:border-garden">
            <span className="font-mono text-xs text-muted-foreground">vault → </span>
            <span className="font-mono text-xs text-foreground">
              {stats.totalNotes} notes · {stats.totalWords.toLocaleString()} words
              {views > 0 ? ` · ${views.toLocaleString()} views` : ""}
            </span>
          </li>
        </ul>
      </section>

      {/* # featured */}
      {featured.length > 0 && (
        <section id="featured" className="scroll-mt-10">
          <div className="not-prose mt-9 mb-3 flex items-baseline justify-between">
            <h2 className="font-mono text-base font-semibold text-heading">
              <span className="mr-1.5 font-normal text-muted-foreground/60">#</span>
              featured
            </h2>
            <span className="font-mono text-[11px] text-muted-foreground/60">~/featured</span>
          </div>
          <ul className="not-prose space-y-1.5 text-[14px]">
            {featured.map((n) => (
              <li
                key={n.slug}
                className="flex items-baseline justify-between gap-4 border-l-2 border-border pl-3 py-1 transition-colors hover:border-garden"
              >
                <GardenLink
                  href={pathToNoteHref(n.path)}
                  className="text-foreground/90 hover:text-garden hover:underline underline-offset-4 transition-colors"
                >
                  {n.title}
                </GardenLink>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                  {formatShortDate(n.publishDate ?? n.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* # recently tended */}
      {recent.length > 0 && (
        <section id="recently-tended" className="scroll-mt-10">
          <div className="not-prose mt-9 mb-3 flex items-baseline justify-between">
            <h2 className="font-mono text-base font-semibold text-heading">
              <span className="mr-1.5 font-normal text-muted-foreground/60">#</span>
              recently tended
            </h2>
            <span className="font-mono text-[11px] text-muted-foreground/60">~/recent</span>
          </div>
          <ul className="not-prose space-y-1.5 text-[14px]">
            {recent.map((n) => (
              <li
                key={n.slug}
                className="flex items-baseline justify-between gap-4 border-l-2 border-border pl-3 py-1 transition-colors hover:border-garden"
              >
                <GardenLink
                  href={pathToNoteHref(n.path)}
                  className="text-foreground/90 hover:text-garden hover:underline underline-offset-4 transition-colors"
                >
                  {n.title}
                </GardenLink>
                <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                  {formatShortDate(n.updatedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* # explore */}
      <section id="explore" className="scroll-mt-10">
        <div className="not-prose mt-9 mb-3 flex items-baseline justify-between">
          <h2 className="font-mono text-base font-semibold text-heading">
            <span className="mr-1.5 font-normal text-muted-foreground/60">#</span>
            explore
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground/60">~/explore</span>
        </div>
        <ul className="not-prose space-y-1.5 text-[14px]">
          <li className="border-l-2 border-border pl-3 py-1 transition-colors hover:border-garden">
            <GardenLink
              href="/Manuscripts/books"
              className="text-foreground/90 hover:text-garden hover:underline underline-offset-4 transition-colors"
            >
              Manuscripts &amp; Notebooks
            </GardenLink>
            <span className="text-muted-foreground"> — handwritten notebooks and study PDFs</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
