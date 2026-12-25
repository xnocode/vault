"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GardenLink } from "./vault-link";
import { pathToNoteHref } from "@/lib/note-href";
import type { NoteSummary } from "@/lib/notes";

export interface PhotoItem {
  src: string;
  alt: string;
  noteTitle: string;
  notePath: string;
  noteSlug: string;
  date: string;
  year: string;
}

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg)(\?.*)?$/i;

function getYear(iso: string | null | undefined): string {
  if (!iso) return "archive";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "archive";
  return String(d.getFullYear());
}

/**
 * Extracts unique images from published note HTML payloads at runtime,
 * rendered in an ellie.wtf / Black Notes justified gallery with lightbox.
 */
export function PhotosView({ notes }: { notes: NoteSummary[] }) {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPhotos() {
      const seen = new Set<string>();
      const found: PhotoItem[] = [];

      // Fetch note JSONs in parallel batches to discover embedded images
      const batchSize = 12;
      for (let i = 0; i < notes.length; i += batchSize) {
        if (cancelled) return;
        const batch = notes.slice(i, i + batchSize);
        const results = await Promise.all(
          batch.map(async (note) => {
            try {
              const res = await fetch(`/notes/${encodeURIComponent(note.slug)}.json`);
              if (!res.ok) return [];
              const detail = (await res.json()) as { html?: string };
              if (!detail.html || !detail.html.includes("<img")) return [];

              const parser = new DOMParser();
              const doc = parser.parseFromString(detail.html, "text/html");
              const imgs = Array.from(doc.querySelectorAll("img"));
              return imgs
                .map((img) => {
                  const src = img.getAttribute("src")?.trim() ?? "";
                  if (!src || src.startsWith("data:image/svg")) return null;
                  if (
                    src.includes("cloudinary.com") ||
                    src.startsWith("/content-assets/") ||
                    IMAGE_EXT_RE.test(src)
                  ) {
                    return {
                      src,
                      alt: img.getAttribute("alt")?.trim() || note.title,
                      noteTitle: note.title,
                      notePath: note.path,
                      noteSlug: note.slug,
                      date: note.publishDate || note.createdAt || note.updatedAt || "",
                      year: getYear(note.publishDate || note.createdAt || note.updatedAt),
                    } satisfies PhotoItem;
                  }
                  return null;
                })
                .filter((x): x is PhotoItem => x !== null);
            } catch {
              return [];
            }
          })
        );

        for (const list of results) {
          for (const item of list) {
            if (seen.has(item.src)) continue;
            seen.add(item.src);
            found.push(item);
          }
        }
      }

      if (!cancelled) {
        found.sort((a, b) => b.date.localeCompare(a.date));
        setPhotos(found);
        setLoading(false);
      }
    }

    loadPhotos();
    return () => {
      cancelled = true;
    };
  }, [notes]);

  const years = useMemo(() => {
    const set = new Set<string>();
    photos.forEach((p) => set.add(p.year));
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [photos]);

  const visiblePhotos = useMemo(() => {
    if (activeFilter === "all") return photos;
    return photos.filter((p) => p.year === activeFilter);
  }, [photos, activeFilter]);

  const groupedByYear = useMemo(() => {
    const map = new Map<string, { photo: PhotoItem; index: number }[]>();
    visiblePhotos.forEach((photo, index) => {
      const list = map.get(photo.year) ?? [];
      list.push({ photo, index });
      map.set(photo.year, list);
    });
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [visiblePhotos]);

  const openAt = useCallback((idx: number) => {
    setActiveIdx(idx);
  }, []);

  const close = useCallback(() => {
    setActiveIdx(null);
  }, []);

  const step = useCallback(
    (delta: number) => {
      if (activeIdx === null || visiblePhotos.length === 0) return;
      setActiveIdx((activeIdx + delta + visiblePhotos.length) % visiblePhotos.length);
    },
    [activeIdx, visiblePhotos.length]
  );

  // Sync native <dialog> open state
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (activeIdx !== null) {
      if (!dlg.open) dlg.showModal();
    } else {
      if (dlg.open) dlg.close();
    }
  }, [activeIdx]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (activeIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        step(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        step(1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeIdx, step, close]);

  const activePhoto = activeIdx !== null ? visiblePhotos[activeIdx] : null;
  const activeDim = activePhoto ? dims[activePhoto.src] : undefined;

  return (
    <div className="garden-fade-in photos-page section-page mx-auto w-full">
      {/* Full-width ellie.wtf header */}
      <header className="bn-home-head">
        <div className="bn-home-top">
          <GardenLink href="/" className="bn-site-title">
            xnocode<span className="bn-cursor" aria-hidden="true">~</span>
          </GardenLink>
          <span className="bn-current-path">~/photos</span>
        </div>
        <nav className="bn-home-nav" aria-label="Site">
          <GardenLink href="/">notes</GardenLink>
          <GardenLink href="/?view=photos" aria-current="page">photos</GardenLink>
          <a href="https://github.com/xnocode" target="_blank" rel="noopener noreferrer">github</a>
        </nav>
      </header>

      <div className="bn-section-header mb-2 mt-6">
        <h1 className="text-[1.5rem] font-bold text-[var(--fg-strong)]">
          <span className="font-normal opacity-30"># </span>photos
        </h1>
        <span className="bn-section-path">~/photos</span>
      </div>

      <p className="section-description">
        Things I&apos;ve seen or embedded across the vault —{" "}
        {loading ? "scanning…" : `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`}.
      </p>

      {!loading && years.length > 0 && (
        <div className="photo-filters" role="group" aria-label="Filter photos by year">
          <div className="photo-filter-row">
            <span className="photo-filter-label">year</span>
            <button
              type="button"
              className={`photo-filter ${activeFilter === "all" ? "is-active" : ""}`}
              onClick={() => {
                setActiveIdx(null);
                setActiveFilter("all");
              }}
            >
              all
            </button>
            {years.map((y) => (
              <button
                key={y}
                type="button"
                className={`photo-filter ${activeFilter === y ? "is-active" : ""}`}
                onClick={() => {
                  setActiveIdx(null);
                  setActiveFilter(y);
                }}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="empty-note">Loading photos from vault…</p>
      ) : photos.length === 0 ? (
        <p className="empty-note">
          No photos found in published notes yet. Add images to any note with{" "}
          <code className="plain bg-[var(--bg-2)] px-1.5 py-0.5 rounded text-[var(--code)] text-xs">
            ![[image.jpg]]
          </code>{" "}
          and run{" "}
          <code className="plain bg-[var(--bg-2)] px-1.5 py-0.5 rounded text-[var(--code)] text-xs">
            bun run publish
          </code>
          .
        </p>
      ) : (
        groupedByYear.map(([year, items]) => (
          <section key={year}>
            <h2 className="photos-year">{year}</h2>
            <div className="photo-grid gallery">
              {items.map(({ photo, index }) => {
                const ar = ratios[photo.src] ?? 1.5;
                return (
                  <img
                    key={photo.src}
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                    className="zoomable"
                    style={{ ["--ar" as string]: ar }}
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                        const ratio = el.naturalWidth / el.naturalHeight;
                        setRatios((prev) =>
                          prev[photo.src] === ratio ? prev : { ...prev, [photo.src]: ratio }
                        );
                        setDims((prev) =>
                          prev[photo.src]
                            ? prev
                            : {
                                ...prev,
                                [photo.src]: {
                                  w: el.naturalWidth,
                                  h: el.naturalHeight,
                                },
                              }
                        );
                      }
                    }}
                    onClick={() => openAt(index)}
                  />
                );
              })}
            </div>
          </section>
        ))
      )}

      {/* Full-screen Black Notes / ellie.wtf lightbox */}
      <dialog
        ref={dialogRef}
        className={`lightbox ${activePhoto ? "has-caption" : ""}`}
        aria-label="Image viewer"
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        {activePhoto && (
          <>
            <img src={activePhoto.src} alt={activePhoto.alt} />
            <button
              type="button"
              className="lightbox-close"
              aria-label="Close (Escape)"
              onClick={close}
            >
              ×
            </button>
            {visiblePhotos.length > 1 && (
              <>
                <button
                  type="button"
                  className="lightbox-prev"
                  aria-label="Previous image"
                  onClick={() => step(-1)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="lightbox-next"
                  aria-label="Next image"
                  onClick={() => step(1)}
                >
                  ›
                </button>
              </>
            )}
            <span className="lightbox-counter">
              {(activeIdx ?? 0) + 1} / {visiblePhotos.length}
            </span>
            <div className="lightbox-caption">
              <span className="lightbox-text">{activePhoto.alt}</span>
              <GardenLink
                href={pathToNoteHref(activePhoto.notePath)}
                onClick={() => close()}
              >
                from {activePhoto.noteTitle}
              </GardenLink>
              <span className="lightbox-exif">
                {activeDim ? `${activeDim.w} × ${activeDim.h}` : ""}
              </span>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
