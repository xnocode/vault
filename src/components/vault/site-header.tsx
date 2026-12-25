"use client";

import { GardenLink } from "./vault-link";
import { Search, Menu, Github } from "lucide-react";
import { VaultMark } from "./vault-mark";
import { useSearchParams } from "next/navigation";
import { useUIStore } from "@/lib/ui-store";

const NAV_ITEMS = [
  { label: "Vault", href: "/", key: "home" },
  { label: "About", href: "/about", key: "about" },
];

function useActiveKey(): string {
  const sp = useSearchParams();
  const p = sp.get("p");
  const view = sp.get("view");
  const tag = sp.get("tag");
  if (p) return p === "about" ? "about" : "note";
  if (view) return view;
  if (tag) return "tags";
  return "home";
}

export function SiteHeader() {
  const active = useActiveKey();
  const { setSearchOpen, mobileNavOpen, setMobileNavOpen } = useUIStore();
  const navItems = NAV_ITEMS;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background lg:hidden">
        <div className="mx-auto flex h-14 max-w-full items-center gap-3 px-4 sm:px-6">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
            aria-label="Toggle navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Logo */}
          <GardenLink
            href="/"
            className="group flex items-center gap-2 font-mono text-base font-bold tracking-tight text-heading"
          >
            <VaultMark className="h-5 w-5 border border-border" />
            <span className="hidden sm:inline">
              xnocode<span className="bn-cursor" aria-hidden="true">~</span>
            </span>
          </GardenLink>

          {/* Desktop nav */}
          <nav className="ml-2 hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const isActive =
                item.key === active ||
                (item.key === "home" && active === "home");
              return (
                <GardenLink
                  key={item.key}
                  href={item.href}
                  className={`nav-link rounded-md px-3 py-1.5 text-sm font-medium ${
                    isActive ? "active" : ""
                  }`}
                >
                  {item.label}
                </GardenLink>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <GardenLink
              href="/?view=photos"
              className="inline-flex h-9 items-center rounded-md border border-border bg-[var(--bg-1)] px-2.5 font-mono text-xs text-muted-foreground transition-colors hover:border-[var(--fg-mid)] hover:text-foreground"
            >
              photos
            </GardenLink>
            {/* Search trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group inline-flex h-9 items-center gap-2 rounded-md border border-border bg-[var(--bg-1)] px-3 font-mono text-xs text-muted-foreground transition-colors hover:border-[var(--fg-mid)] hover:text-foreground"
              aria-label="Search notes"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">search</span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                ⌘K
              </kbd>
            </button>
            <a
              href="https://github.com/xnocode"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-[var(--bg-1)] text-muted-foreground transition-colors hover:border-[var(--fg-mid)] hover:text-foreground"
            >
              <Github className="h-4 w-4" />
            </a>
          </div>
        </div>
      </header>
    </>
  );
}
