"use client";

import { useCallback } from "react";

const SCROLL_STORE_KEY = "vault:scroll-positions";
const scrollCache = new Map<string, number>();
let lastNavigationType: "push" | "pop" = "push";

function getCurrentRouteKey(): string {
  if (typeof window === "undefined") return "/";
  return `${window.location.pathname}${window.location.search}`;
}

function hydrateScrollCache() {
  if (typeof window === "undefined" || scrollCache.size > 0) return;
  try {
    const raw = sessionStorage.getItem(SCROLL_STORE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw) as Record<string, number>;
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
        scrollCache.set(k, v);
      }
    }
  } catch {
    /* ignore */
  }
}

export function saveScrollForCurrentRoute(scrollY?: number) {
  if (typeof window === "undefined") return;
  hydrateScrollCache();
  const key = getCurrentRouteKey();
  const y = typeof scrollY === "number" ? scrollY : window.scrollY;
  scrollCache.set(key, y);
  try {
    const obj: Record<string, number> = {};
    scrollCache.forEach((val, k) => {
      obj[k] = val;
    });
    sessionStorage.setItem(SCROLL_STORE_KEY, JSON.stringify(obj));
  } catch {
    /* ignore */
  }
}

export function getSavedScroll(routeKey: string): number {
  if (typeof window === "undefined") return 0;
  hydrateScrollCache();
  return scrollCache.get(routeKey) ?? 0;
}

export function consumeNavigationType(): "push" | "pop" {
  const t = lastNavigationType;
  lastNavigationType = "push";
  return t;
}

export function markPopStateNavigation() {
  lastNavigationType = "pop";
}

/**
 * Instant navigation for the single-page vault.
 *
 * Uses the native History API instead of the Next router: the App Router
 * keeps usePathname/useSearchParams in sync with pushState automatically
 * (Next ≥14.1), and no RSC payload is fetched — view switches render in
 * the same frame with zero server round trips.
 *
 * Saves the outgoing route's scroll position before navigating so browser
 * Back/Forward always restores the exact scroll offset.
 */
export function navigate(
  href: string,
  options?: { replace?: boolean; scroll?: boolean }
) {
  const { replace = false, scroll = true } = options ?? {};
  // Capture the current page's scroll offset BEFORE changing URL or scrolling
  saveScrollForCurrentRoute(window.scrollY);
  lastNavigationType = "push";

  if (replace) {
    window.history.replaceState({}, "", href);
  } else {
    window.history.pushState({}, "", href);
  }
  if (scroll) {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
}

/**
 * Renders a real <a> so middle-click, ctrl+click, hover-status, and screen
 * readers behave exactly like a normal link; plain left-clicks navigate
 * instantly via pushState instead.
 */
export function VaultLink({
  href,
  children,
  onClick,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>) => {
      onClick?.(e);
      if (e.defaultPrevented) return;
      // Only intercept plain left-clicks on internal path links
      if (
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      if (!href.startsWith("/") || href.startsWith("//")) return;
      e.preventDefault();
      navigate(href);
    },
    [href, onClick]
  );

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
