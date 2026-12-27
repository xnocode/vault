/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { List, X } from "lucide-react";
import type { TocItem } from "./table-of-contents";

const HEADER_OFFSET = 140;
const FILTER_THRESHOLD = 12;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Floating bottom-right `#` button (stacked directly above the `↑` scroll-to-top
 * button) for notes with 2+ headings. Clicking opens a frosted pure-black
 * section list with auto-scroll to the active heading and an automatic filter
 * input when a note has 12+ headings.
 */
export function NoteIndex({ items }: { items: TocItem[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [mounted, setMounted] = useState(false);
  const [hasTopBtn, setHasTopBtn] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (items.length < 2) return;

    const updateFromScroll = () => {
      const scrollTop =
        document.documentElement.scrollTop || document.body.scrollTop;
      setHasTopBtn(scrollTop > 300);

      const headings = items
        .map((item, idx) => ({ idx, el: document.getElementById(item.id) }))
        .filter((e): e is { idx: number; el: HTMLElement } => e.el !== null);

      if (headings.length === 0) return;

      const atBottom =
        window.scrollY > 0 &&
        window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - 24;
      if (atBottom) {
        setActiveIdx(headings[headings.length - 1].idx);
        return;
      }

      let current = headings[0].idx;
      for (const h of headings) {
        if (h.el.getBoundingClientRect().top <= HEADER_OFFSET) {
          current = h.idx;
        } else {
          break;
        }
      }
      setActiveIdx(current);
    };

    updateFromScroll();
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateFromScroll);
  }, [items]);

  // Auto-scroll active heading into view when menu opens
  useEffect(() => {
    if (!open) {
      setFilter("");
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      activeBtnRef.current?.scrollIntoView({ block: "center" });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const indexedItems = useMemo(
    () => items.map((item, idx) => ({ item, idx })),
    [items]
  );

  const visibleItems = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return indexedItems;
    return indexedItems.filter(({ item }) =>
      item.text.toLowerCase().includes(q)
    );
  }, [indexedItems, filter]);

  if (!mounted || items.length < 2) return null;

  const minLevel = Math.min(...items.map((i) => i.level));
  const showFilter = items.length >= FILTER_THRESHOLD;

  const jumpTo = (idx: number, id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    setActiveIdx(idx);
    setOpen(false);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", `#${id}`);
  };

  return createPortal(
    <div
      ref={containerRef}
      className={`fixed right-6 z-50 flex flex-col items-end transition-[bottom] duration-200 ease-out ${
        hasTopBtn ? "bottom-[4.5rem]" : "bottom-6"
      }`}
    >
      {open && (
        <nav
          aria-label="Sections"
          className="mb-3 flex max-h-[60vh] w-[min(17rem,calc(100vw-3rem))] flex-col overflow-hidden rounded-md border border-white/10 bg-black/80 backdrop-blur-xl vault-fade-in"
        >
          {showFilter && (
            <div className="border-b border-white/10 px-3 py-2">
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="filter sections"
                aria-label="Filter sections"
                autoComplete="off"
                className="w-full border-none bg-transparent p-0 font-mono text-[0.76rem] text-[var(--fg-strong)] placeholder:text-[var(--fg-faint)] focus:outline-none"
              />
            </div>
          )}

          <ol className="m-0 list-none space-y-0.5 overflow-y-auto px-3 py-2.5 [scrollbar-width:thin]">
            {visibleItems.length === 0 ? (
              <li className="py-1 font-mono text-[0.74rem] text-[var(--fg-faint)]">
                No matching sections.
              </li>
            ) : (
              visibleItems.map(({ item, idx }) => {
                const isActive = idx === activeIdx;
                const indent = Math.max(0, item.level - minLevel) * 12;
                return (
                  <li key={item.id}>
                    <button
                      ref={isActive ? activeBtnRef : undefined}
                      type="button"
                      onClick={() => jumpTo(idx, item.id)}
                      style={{ paddingLeft: `${indent}px` }}
                      className={`flex w-full cursor-pointer items-baseline gap-2.5 border-none bg-transparent py-1.5 text-left font-mono text-[0.78rem] leading-snug transition-colors ${
                        isActive
                          ? "font-medium text-[var(--fg-strong)]"
                          : "text-[var(--fg-dim)] hover:text-[var(--fg-strong)]"
                      }`}
                    >
                      <span
                        className={`flex-shrink-0 text-[0.68rem] tabular-nums ${
                          isActive
                            ? "text-[var(--fg-dim)]"
                            : "text-[var(--fg-faint)]"
                        }`}
                      >
                        {pad(idx + 1)}
                      </span>
                      <span className="truncate">{item.text}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ol>
        </nav>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? "Close sections" : "Open sections"}
        title={open ? "Close sections" : "Sections"}
        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/80 text-[var(--fg-dim)] backdrop-blur-xl transition-colors hover:border-white/25 hover:text-[var(--fg-strong)]"
      >
        {open ? <X className="h-4 w-4" /> : <List className="h-4 w-4" />}
      </button>
    </div>,
    document.body
  );
}

