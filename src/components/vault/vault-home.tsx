/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useState } from "react";
import { GardenLink } from "./vault-link";
import { pathToNoteHref } from "@/lib/note-href";
import { CheckCircle2, Circle, Target } from "lucide-react";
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
  const remainingAmt = Math.max(0, targetAmt - currentAmt);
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

      {/* Money Goal */}
      {showGoal && moneyTarget && (
        <section id="money-goal" className="scroll-mt-10">
          <h2>{moneyTarget.title || "Money Goal"}</h2>
          {moneyTarget.subtitle ? <p>{moneyTarget.subtitle}</p> : null}
          <div className="not-prose mt-3 rounded-lg border border-border/70 bg-card/40 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-medium text-heading">
                <Target className="h-4 w-4 text-garden" />
                <span>
                  {curr}
                  {currentAmt.toLocaleString()}
                  <span className="text-muted-foreground font-normal">
                    {" "}
                    / {curr}
                    {targetAmt.toLocaleString()}
                  </span>
                </span>
              </div>
              <span className="font-mono text-xs font-medium text-garden">
                {goalPct}%
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className="h-full rounded-full bg-garden transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {remainingAmt > 0
                  ? `${curr}${remainingAmt.toLocaleString()} remaining`
                  : "Target reached!"}
              </span>
              {moneyTarget.deadline ? (
                <span>Deadline: {moneyTarget.deadline}</span>
              ) : null}
            </div>

            {moneyTarget.milestones && moneyTarget.milestones.length > 0 && (
              <div className="mt-3.5 grid grid-cols-1 gap-1.5 border-t border-border/50 pt-3 sm:grid-cols-2">
                {moneyTarget.milestones.map((m) => {
                  const reached = Boolean(m.done) || currentAmt >= m.amount;
                  return (
                    <div
                      key={m.label}
                      className={`flex items-center gap-2 text-xs ${
                        reached ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {reached ? (
                        <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-garden" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 flex-shrink-0 opacity-50" />
                      )}
                      <span className={reached ? "line-through opacity-80" : ""}>
                        {m.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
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
