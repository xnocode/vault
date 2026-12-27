"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { navigate } from "./vault-link";
import { ArrowUp } from "lucide-react";

/**
 * Reading progress bar (fixed at the top of the viewport) + a scroll-to-top
 * floating button. Only active on note pages (/?p=...).
 *
 * Also wires up global keyboard shortcuts (Obsidian / Quartz-style):
 *   ⌘K / Ctrl+K  → command palette (handled in command-palette.tsx)
 *   /            → focus / open search
 *   t            → toggle theme
 *   g i          → index
 *   g g          → graph
 *   g t          → tags
 *   g h          → home
 *   [            → previous note
 *   ]            → next note
 *   ?            → show keyboard shortcuts help
 *
 * Implementation note: the progress bar width is driven by direct DOM style
 * mutation (via a ref) inside the scroll handler, NOT via React state, to
 * satisfy the `react-hooks/set-state-in-effect` lint rule and to avoid
 * re-rendering on every scroll event.
 */
export function ReadingProgress() {
  const sp = useSearchParams();
  const pathname = usePathname();
  const currentSlug = sp.get("p") || (pathname && pathname !== "/" ? pathname : null);
  const isNote = !!currentSlug;

  const barRef = useRef<HTMLDivElement>(null);
  const topBtnRef = useRef<HTMLButtonElement>(null);
  const [showTop, setShowTop] = useState(false);

  // Scroll handler — updates the progress bar via DOM and toggles the
  // scroll-to-top button visibility (throttled via rAF).
  useEffect(() => {
    let ticking = false;
    let lastShow = false;
    const update = () => {
      ticking = false;
      const el = document.documentElement;
      const scrollTop = el.scrollTop || document.body.scrollTop;
      const scrollHeight = el.scrollHeight - el.clientHeight;
      const pct = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
      const clamped = Math.min(100, Math.max(0, pct));
      const hasNote = isNote || !!document.getElementById("note-content");
      if (barRef.current) {
        barRef.current.style.width = hasNote ? clamped + "%" : "0%";
        barRef.current.style.opacity = hasNote ? "1" : "0";
      }
      const shouldShow = hasNote && scrollTop > 300;
      if (shouldShow !== lastShow) {
        lastShow = shouldShow;
        setShowTop(shouldShow);
      }
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isNote, currentSlug]);

  // Keyboard shortcuts
  useEffect(() => {
    let gPressed = false;
    let gTimer: ReturnType<typeof setTimeout> | null = null;

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const tag = target?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.altKey || e.shiftKey) return;

      // g-prefix sequences
      if (e.key === "g" && !e.metaKey && !e.ctrlKey) {
        if (gPressed) return;
        gPressed = true;
        if (gTimer) clearTimeout(gTimer);
        gTimer = setTimeout(() => {
          gPressed = false;
        }, 800);
        return;
      }
      if (gPressed) {
        if (e.key === "l") {
          e.preventDefault();
          navigate("/?view=life");
        } else if (e.key === "h") {
          e.preventDefault();
          navigate("/");
        }
        gPressed = false;
        if (gTimer) clearTimeout(gTimer);
        return;
      }

      // Single-key shortcuts
      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        window.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "k",
            metaKey: true,
            bubbles: true,
          })
        );
      } else if (e.key === "t" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        document.dispatchEvent(new CustomEvent("vault-toggle-theme"));
      } else if (e.key === "[") {
        const prevLink = Array.from(
          document.querySelectorAll<HTMLAnchorElement>("nav a[href*='p=']")
        ).find((a) =>
          a.querySelector(".uppercase")?.textContent?.includes("Previous")
        );
        prevLink?.click();
      } else if (e.key === "]") {
        const nextLink = Array.from(
          document.querySelectorAll<HTMLAnchorElement>("nav a[href*='p=']")
        ).find((a) =>
          a.querySelector(".uppercase")?.textContent?.includes("Next")
        );
        nextLink?.click();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <>
      {/* Reading progress bar */}
      <div
        ref={barRef}
        className="fixed left-0 top-0 z-50 h-[2px] bg-[var(--fg-strong)] transition-[width] duration-150 ease-out"
        style={{
          width: "0%",
          opacity: 0,
        }}
        aria-hidden="true"
      />

      {/* Scroll to top */}
      {showTop && (
        <button
          ref={topBtnRef}
          type="button"
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 z-40 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/80 text-[var(--fg-dim)] backdrop-blur-xl transition-colors hover:border-white/25 hover:text-[var(--fg-strong)] vault-fade-in"
          aria-label="Scroll to top"
          title="Back to top"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </>
  );
}
