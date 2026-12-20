/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useState } from "react";
import { GardenLink } from "./vault-link";
import { pathToNoteHref } from "@/lib/note-href";
import { Target } from "lucide-react";
import type { NoteSummary, TagInfo, GraphData } from "@/lib/notes";
import type { MoneyTarget } from "./vault-client-router";

interface HomeData {
  recent: NoteSummary[];
  featured: NoteSummary[];
  tags: TagInfo[];
  graph: GraphData;
  onThisDay: NoteSummary[];
  moneyTarget?: MoneyTarget;
  stats: {
    totalNotes: number;
    totalWords: number;
    totalLinks: number;
    totalTags: number;
    lastUpdated: string | null;
    totalVisitors: number;
  };
}

export function GardenHome({ data }: { data: HomeData }) {
  const { recent, featured, stats, moneyTarget } = data;
  const [views, setViews] = useState<number>(stats.totalVisitors);

  const showGoal = Boolean(moneyTarget?.enabled && moneyTarget.target > 0);
  const currentAmt = moneyTarget?.current ?? 0;
  const targetAmt = moneyTarget?.target ?? 0;
  const goalPct = targetAmt > 0 ? Math.min(100, Math.round((currentAmt / targetAmt) * 100)) : 0;
  const curr = moneyTarget?.currency ?? "$";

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
      <h1>xnocode</h1>
      <p>
        Welcome to xnocode — a living collection of notes, essays, and ideas grown in Obsidian ({stats.totalNotes} notes, {stats.totalWords.toLocaleString()} words
        {views > 0 ? `, ${views.toLocaleString()} views` : ""}). Browse folders in the sidebar or explore the interactive graph on the right.
      </p>

      {/* Money Goal (sleek inline bar right under xnocode intro) */}
      {showGoal && moneyTarget && (
        <div className="not-prose mt-4 mb-6 rounded-md border border-border/60 bg-sidebar/50 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-heading sm:text-[13px]">
              <Target className="h-3.5 w-3.5 text-garden" />
              <span>
                {curr}
                {currentAmt.toLocaleString()}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  / {curr}
                  {targetAmt.toLocaleString()}
                </span>
              </span>
            </div>
            <span className="font-mono text-[11px] font-medium text-garden">
              {goalPct}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
            <div
              className="money-flow-bar h-full rounded-full transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
            <span>{curr}0</span>
            <span>
              {curr}
              {targetAmt.toLocaleString()}
            </span>
          </div>
        </div>
      )}

      {/* Featured */}
      {featured.length > 0 && (
        <section id="featured" className="scroll-mt-10">
          <h2>Featured</h2>
          <p>Selected notes and starting points across the garden.</p>
          <ul>
            {featured.map((n) => (
              <li key={n.slug}>
                <GardenLink
                  href={pathToNoteHref(n.path)}
                  className="text-garden hover:underline font-medium"
                >
                  {n.title}
                </GardenLink>
                {n.description ? (
                  <span className="text-muted-foreground"> — {n.description}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Recently tended */}
      {recent.length > 0 && (
        <section id="recently-tended" className="scroll-mt-10">
          <h2>Recently tended</h2>
          <p>Notes most recently updated or planted.</p>
          <ul>
            {recent.map((n) => (
              <li key={n.slug}>
                <GardenLink
                  href={pathToNoteHref(n.path)}
                  className="text-garden hover:underline font-medium"
                >
                  {n.title}
                </GardenLink>
                {n.description ? (
                  <span className="text-muted-foreground"> — {n.description}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Explore */}
      <section id="explore" className="scroll-mt-10">
        <h2>Explore</h2>
        <p>Browse manuscripts and notebooks.</p>
        <ul>
          <li>
            <GardenLink href="/Manuscripts/books" className="text-garden hover:underline">
              Manuscripts &amp; Notebooks
            </GardenLink>{" "}
            <span className="text-muted-foreground">— Handwritten notebooks and study PDFs</span>
          </li>
        </ul>
      </section>

      </div>
  );
}
