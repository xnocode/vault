"use client";

import { useEffect, useRef, useState, useLayoutEffect, useMemo, useCallback } from "react";
import { VaultLink, navigate } from "./vault-link";
import {
  Calendar,
  Link2,
  Share2,
  Shuffle,
  Check,
  Printer,
  User,
} from "lucide-react";
import type { NoteDetail, NoteSummary, GraphData } from "@/lib/notes";
import { TableOfContents, extractToc } from "./table-of-contents";
import { NoteIndex } from "./note-index";
import { LocalGraph } from "./local-graph";
import { useRecordVisit } from "./reading-history";
import { CodeBlockRunner } from "./code-block-runner";
import { useUIStore } from "@/lib/ui-store";
import { pathToNoteHref } from "@/lib/note-href";

/** Strip a leading <h1>…</h1> from rendered HTML (title shown separately). */
function stripLeadingH1(html: string, title: string): string {
  const trimmed = html.trimStart();
  const m = trimmed.match(/^<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!m) return html;
  let innerText = m[1];
  let prev = "";
  while (innerText !== prev) {
    prev = innerText;
    innerText = innerText.replace(/<[^>]+>/g, "");
  }
  innerText = innerText.trim();
  // Only strip if it matches the title (case-insensitive) or is short
  if (
    innerText.toLowerCase() === title.toLowerCase() ||
    innerText.length < 80
  ) {
    return trimmed.slice(m[0].length).trimStart();
  }
  return html;
}

const MERMAID_CDN =
  "https://cdn.jsdelivr.net/npm/mermaid@11.16.0/dist/mermaid.min.js";

let mermaidPromise: Promise<any> | null = null;

/** Load mermaid once per session from CDN (bundler-agnostic). */
function loadMermaidFromCDN(): Promise<any> {
  if (mermaidPromise) return mermaidPromise;
  mermaidPromise = new Promise((resolve, reject) => {
    const w = window as any;
    if (w.mermaid) return resolve(w.mermaid);
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-mermaid-cdn]`
    );
    const script = existing ?? document.createElement("script");
    script.src = MERMAID_CDN;
    script.async = true;
    script.dataset.mermaidCdn = "1";
    script.onload = () =>
      w.mermaid ? resolve(w.mermaid) : reject(new Error("mermaid global missing"));
    script.onerror = () => {
      mermaidPromise = null; // allow retry on next note
      reject(new Error("failed to load mermaid from CDN"));
    };
    if (!existing) document.head.appendChild(script);
  });
  return mermaidPromise;
}

interface LightboxImage {
  src: string;
  caption: string;
  exif: string;
}

export function NoteView({
  note,
  graph,
  allNotes = [],
}: {
  note: NoteDetail;
  graph?: GraphData;
  allNotes?: NoteSummary[];
}) {
  const readerMode = useUIStore((s) => s.readerMode);
  const [copied, setCopied] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [loadingRandom, setLoadingRandom] = useState(false);
  const [lightboxList, setLightboxList] = useState<LightboxImage[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const lightboxRef = useRef<HTMLDialogElement>(null);

  const html = stripLeadingH1(note.html, note.title);
  const htmlObj = useMemo(() => ({ __html: html }), [html]);
  const tocItems = useMemo(() => extractToc(note.html), [note.html]);

  // Record this visit in the reading history (localStorage).
  useRecordVisit(note.slug, note.title);

  // Inject Article / BlogPosting JSON-LD structured data for search engines.
  useEffect(() => {
    const id = "vault-note-jsonld";
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    const script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": note.type === "post" ? "BlogPosting" : "Article",
      headline: note.title,
      author: {
        "@type": "Person",
        name: note.author || "Ridoy",
      },
      ...(note.publishDate ? { datePublished: note.publishDate } : {}),
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": `https://xnocode.vercel.app${pathToNoteHref(note.path)}`,
      },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [note.slug, note.title, note.author, note.publishDate, note.path, note.type]);

  // --- Note action bar handlers ---
  const copyLink = useCallback(async () => {
    const url = `${window.location.origin}/?p=${encodeURIComponent(note.slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied("link");
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore */
    }
  }, [note.slug]);

  const shareNote = useCallback(async () => {
    const url = `${window.location.origin}/?p=${encodeURIComponent(note.slug)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: note.title,
          text: note.description ?? "",
          url,
        });
      } catch {
        /* user cancelled */
      }
    } else {
      // Fallback: copy to clipboard
      try {
        await navigator.clipboard.writeText(url);
        setCopied("share");
        setTimeout(() => setCopied(null), 1500);
      } catch {
        /* ignore */
      }
    }
  }, [note.slug, note.title, note.description]);

  const randomNote = useCallback(async () => {
    setLoadingRandom(true);
    try {
      const res = await fetch(`/api/random?except=${encodeURIComponent(note.slug)}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.slug) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        navigate(`/?p=${encodeURIComponent(data.slug)}`);
      }
    } catch {
      /* ignore */
    } finally {
      setLoadingRandom(false);
    }
  }, [note.slug]);

  const printNote = useCallback(() => {
    window.print();
  }, []);

  // --- After HTML is injected: wire up mermaid, copy buttons, callouts ---
  useLayoutEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    // 1. Callout collapse toggling
    const calloutTitles = root.querySelectorAll(
      ".callout.collapsible > .callout-title"
    );
    const calloutHandlers: Array<() => void> = [];
    calloutTitles.forEach((titleEl) => {
      const handler = (e: Event) => {
        e.preventDefault();
        const callout = (titleEl as HTMLElement).closest(".callout");
        callout?.classList.toggle("is-collapsed");
      };
      titleEl.addEventListener("click", handler);
      calloutHandlers.push(() => titleEl.removeEventListener("click", handler));
    });

    // 2. Copy buttons on code blocks
    const pres = root.querySelectorAll("pre");
    const copyHandlers: Array<() => void> = [];
    pres.forEach((pre) => {
      if (pre.querySelector(".copy-btn")) return;
      const btn = document.createElement("button");
      btn.className = "copy-btn";
      btn.setAttribute(
        "aria-label",
        "Copy code"
      );
      btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
      btn.style.cssText =
        "background:var(--surface-2);border:1px solid var(--border);color:var(--foreground);padding:4px;border-radius:5px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;";
      const handler = async () => {
        const code = pre.querySelector("code");
        const text = code?.textContent ?? "";
        try {
          await navigator.clipboard.writeText(text);
          btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
          btn.style.color = "var(--vault)";
          setTimeout(() => {
            btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
            btn.style.color = "var(--foreground)";
          }, 1500);
        } catch {
          /* ignore */
        }
      };
      btn.addEventListener("click", handler);
      copyHandlers.push(() => btn.removeEventListener("click", handler));
      pre.appendChild(btn);
    });

    // 3. Mermaid rendering (isolated per diagram with fallback handling)
    // NOTE: loaded via CDN <script> instead of `import("mermaid")` — Turbopack
    // hangs on dynamic package import without fetching chunks.
    let mermaidObserver: IntersectionObserver | null = null;
    let mermaidCancelled = false;
    const mermaidDivs = root.querySelectorAll(".mermaid");
    if (mermaidDivs.length > 0) {
      Promise.all([
        loadMermaidFromCDN(),
        document.fonts?.ready ?? Promise.resolve(),
      ])
        .then(([mermaid]) => {
          if (mermaidCancelled) return;
          const isDark =
            document.documentElement.classList.contains("dark") ||
            !document.documentElement.classList.contains("light");

          const resolvedMono =
            getComputedStyle(document.body).fontFamily ||
            "monospace";

          mermaid.initialize({
            startOnLoad: false,
            securityLevel: "strict",
            theme: isDark ? "dark" : "default",
            fontFamily: resolvedMono,
            flowchart: {
              htmlLabels: false,
              padding: 18,
              useMaxWidth: true,
              curve: "basis",
            },
            themeVariables: isDark
              ? {
                background: "#0d0d0d",
                primaryColor: "#d4d4d8",
                primaryTextColor: "#fafafa",
                primaryBorderColor: "#52525b",
                lineColor: "#a1a1aa",
                secondaryColor: "#171717",
                tertiaryColor: "#0d0d0d",
                fontFamily: resolvedMono,
                fontSize: "14px",
              }
              : {
                background: "#ffffff",
                primaryColor: "#4a7c6f",
                primaryTextColor: "#1a1a1e",
                primaryBorderColor: "#4a7c6f",
                lineColor: "#4a7c6f",
                secondaryColor: "#f4f4f6",
                tertiaryColor: "#eaebee",
                fontFamily: resolvedMono,
                fontSize: "14px",
              },
          });

          // Re-query live unprocessed nodes
          const liveDivs = Array.from(
            root.querySelectorAll(".mermaid:not([data-processed])")
          ) as HTMLElement[];
          if (liveDivs.length === 0) return;

          // Double defense: normalize unicode spaces directly on DOM nodes
          liveDivs.forEach((el) => {
            if (el.textContent) {
              el.textContent = el.textContent
                .replace(/[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, " ")
                .replace(/[\u200b\u200c\u200d\u200e\u200f\ufeff]/g, "")
                .trim();
            }
          });

          const renderOne = (div: HTMLElement) => {
            if (mermaidCancelled || div.hasAttribute("data-processed")) return;
            mermaid
              .run({
                nodes: [div],
                suppressErrors: true,
              })
              .catch((err: unknown) =>
                console.error("mermaid rendering error:", err)
              );
          };

          // Lazy-render diagrams as they approach the viewport so notes with
          // dozens/hundreds of diagrams stay fast on mobile and desktop.
          if ("IntersectionObserver" in window) {
            mermaidObserver = new IntersectionObserver(
              (entries) => {
                for (const entry of entries) {
                  if (!entry.isIntersecting) continue;
                  const target = entry.target as HTMLElement;
                  mermaidObserver?.unobserve(target);
                  renderOne(target);
                }
              },
              { rootMargin: "300px 0px" }
            );
            liveDivs.forEach((div) => mermaidObserver?.observe(div));
          } else {
            liveDivs.forEach(renderOne);
          }
        })
        .catch((err: unknown) => console.error("mermaid load failed:", err));
    }

    // 4. Heading copy-link buttons (all headings with ids)
    const headingEls = root.querySelectorAll(
      "h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]"
    ) as NodeListOf<HTMLHeadingElement>;
    const headingHandlers: Array<() => void> = [];
    const LINK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
    const CHECK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    headingEls.forEach((h) => {
      // Skip if a copy-link button is already present inside this heading
      if (h.querySelector(".heading-copy-link")) return;
      const btn = document.createElement("button");
      btn.className = "heading-copy-link";
      btn.setAttribute("aria-label", "Copy link to this section");
      btn.innerHTML = LINK_SVG;
      btn.style.cssText =
        "display:inline-flex;align-items:center;justify-content:center;margin-left:0.5rem;padding:2px;border:none;background:transparent;color:var(--muted-foreground);cursor:pointer;transition:opacity 0.15s ease, color 0.15s ease;vertical-align:middle;";
      const handler = async (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        const hash = h.id;
        if (hash) {
          history.replaceState(null, "", `#${hash}`);
        }
        const url = `${window.location.origin}${pathToNoteHref(
          note.path,
          hash || undefined
        )}`;
        try {
          await navigator.clipboard.writeText(url);
          btn.innerHTML = CHECK_SVG;
          btn.style.color = "var(--vault)";
          setTimeout(() => {
            btn.innerHTML = LINK_SVG;
            btn.style.color = "var(--muted-foreground)";
          }, 1500);
        } catch {
          /* ignore */
        }
      };
      btn.addEventListener("click", handler);
      headingHandlers.push(() => btn.removeEventListener("click", handler));
      // Insert after the existing heading-anchor link if present, else append
      h.appendChild(btn);
    });
    // Make heading-copy-link visible on heading hover (CSS handles via :hover)

    // 4b. Scroll to URL #hash on mount and hashchange (supports both #kebab-id and #Heading+Text)
    const scrollToCurrentHash = () => {
      const rawHash = window.location.hash.replace(/^#/, "");
      if (!rawHash) return;
      let decoded = rawHash;
      try {
        decoded = decodeURIComponent(rawHash.replace(/\+/g, " "));
      } catch {
        /* use rawHash */
      }
      const slugged = decoded
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "-");
      const target =
        document.getElementById(rawHash) ||
        document.getElementById(decoded) ||
        (slugged ? document.getElementById(slugged) : null) ||
        Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")).find(
          (el) => el.textContent?.trim().toLowerCase() === decoded.toLowerCase()
        );
      if (target) {
        const y = target.getBoundingClientRect().top + window.scrollY - 90;
        window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      }
    };
    const hashTimer = setTimeout(scrollToCurrentHash, 60);
    window.addEventListener("hashchange", scrollToCurrentHash);

    // 5. Custom minimal waveform audio player
    const audioCleanups: Array<() => void> = [];
    const audios = root.querySelectorAll<HTMLAudioElement>("audio.audio-embed");
    const SVG_PLAY = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
    const SVG_PAUSE = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z"/></svg>`;
    const fmtTime = (t: number) => {
      if (!isFinite(t) || t < 0) return "0:00";
      const m = Math.floor(t / 60);
      const s = Math.floor(t % 60);
      return `${m}:${String(s).padStart(2, "0")}`;
    };
    audios.forEach((audio) => {
      if (audio.dataset.customized === "true") return;
      audio.dataset.customized = "true";
      audio.removeAttribute("controls");
      audio.style.display = "none";

      const wrap = document.createElement("div");
      wrap.className = "audio-player";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "audio-player-btn";
      playBtn.setAttribute("aria-label", "Play audio");
      playBtn.innerHTML = SVG_PLAY;

      const barsWrap = document.createElement("div");
      barsWrap.className = "audio-player-bars";
      const BAR_COUNT = 36;
      const bars: HTMLSpanElement[] = [];
      for (let i = 0; i < BAR_COUNT; i++) {
        const bar = document.createElement("span");
        bar.className = "audio-player-bar";
        const pct = 28 + Math.round(62 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.55)));
        bar.style.height = `${pct}%`;
        barsWrap.appendChild(bar);
        bars.push(bar);
      }

      const timeEl = document.createElement("span");
      timeEl.className = "audio-player-time";
      timeEl.textContent = "0:00 / 0:00";

      const updateProgress = () => {
        const dur = audio.duration || 0;
        const cur = audio.currentTime || 0;
        timeEl.textContent = `${fmtTime(cur)} / ${fmtTime(dur)}`;
        const ratio = dur > 0 ? cur / dur : 0;
        const playedCount = Math.floor(ratio * BAR_COUNT);
        bars.forEach((b, idx) => b.classList.toggle("is-played", idx < playedCount));
      };

      const onToggle = () => {
        if (audio.paused) audio.play().catch(() => { });
        else audio.pause();
      };
      const onPlay = () => {
        playBtn.innerHTML = SVG_PAUSE;
        playBtn.setAttribute("aria-label", "Pause audio");
      };
      const onPause = () => {
        playBtn.innerHTML = SVG_PLAY;
        playBtn.setAttribute("aria-label", "Play audio");
      };
      const onSeek = (e: MouseEvent) => {
        if (!audio.duration) return;
        const rect = barsWrap.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
      };

      playBtn.addEventListener("click", onToggle);
      barsWrap.addEventListener("click", onSeek);
      audio.addEventListener("play", onPlay);
      audio.addEventListener("pause", onPause);
      audio.addEventListener("ended", onPause);
      audio.addEventListener("timeupdate", updateProgress);
      audio.addEventListener("loadedmetadata", updateProgress);

      wrap.appendChild(playBtn);
      wrap.appendChild(barsWrap);
      wrap.appendChild(timeEl);
      audio.parentNode?.insertBefore(wrap, audio.nextSibling);

      audioCleanups.push(() => {
        playBtn.removeEventListener("click", onToggle);
        barsWrap.removeEventListener("click", onSeek);
        audio.removeEventListener("play", onPlay);
        audio.removeEventListener("pause", onPause);
        audio.removeEventListener("ended", onPause);
        audio.removeEventListener("timeupdate", updateProgress);
        audio.removeEventListener("loadedmetadata", updateProgress);
        wrap.remove();
        delete audio.dataset.customized;
      });
    });

    // 5. Enhance images into Black Notes layouts (1 → figure, 2 → side-by-side .img-pair, 3+ → justified .photo-grid) + captions + lightbox
    const isImageOnlyParagraph = (el: Element): HTMLImageElement[] | null => {
      if (el.tagName !== "P") return null;
      const imgs: HTMLImageElement[] = [];
      for (const child of Array.from(el.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? "").trim() === "") continue;
        if (child.nodeType === Node.ELEMENT_NODE) {
          const ce = child as HTMLElement;
          if (ce.tagName === "BR") continue;
          if (ce.tagName === "IMG" && !ce.classList.contains("ink-embed")) {
            imgs.push(ce as HTMLImageElement);
            continue;
          }
        }
        return null;
      }
      return imgs.length > 0 ? imgs : null;
    };

    const getCleanCaption = (img: HTMLImageElement): string => {
      const explicit = img.getAttribute("data-caption")?.trim() || img.getAttribute("title")?.trim();
      const raw = explicit || img.getAttribute("alt")?.trim() || "";
      const cleaned = raw
        .replace(/\s*\|\s*\d+\s*x\s*\d+\s*/gi, "")
        .replace(/^\s*\d+\s*x\s*\d+\s*$/i, "")
        .replace(/,\s*\d+\s*x\s*\d+\s*$/i, "")
        .trim();
      // Hide bare filenames like "vault-illustration.png"
      if (!cleaned || /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(cleaned)) return "";
      return cleaned;
    };

    const makeFigure = (img: HTMLImageElement): HTMLElement => {
      const fig = document.createElement("figure");
      const cap = getCleanCaption(img);
      img.classList.add("zoomable");
      img.loading = "lazy";
      fig.appendChild(img);
      if (cap) {
        const fc = document.createElement("figcaption");
        fc.textContent = cap;
        fig.appendChild(fc);
      }
      const applyRatio = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          const ar = img.naturalWidth / img.naturalHeight;
          fig.style.setProperty("--ar", ar.toFixed(4));
          if (ar < 0.8 && fig.parentElement?.classList.contains("photo-grid") === false && fig.parentElement?.classList.contains("img-pair") === false) {
            img.classList.add("tall-img");
          }
        }
      };
      if (img.complete && img.naturalWidth > 0) applyRatio();
      else img.addEventListener("load", applyRatio, { once: true });
      return fig;
    };

    // Walk top-level children and group consecutive image-only <p> blocks
    const children = Array.from(root.children);
    let idx = 0;
    while (idx < children.length) {
      const firstImgs = isImageOnlyParagraph(children[idx]);
      if (!firstImgs) {
        idx++;
        continue;
      }
      const runEls: Element[] = [children[idx]];
      const runImgs: HTMLImageElement[] = [...firstImgs];
      let j = idx + 1;
      while (j < children.length) {
        const more = isImageOnlyParagraph(children[j]);
        if (!more) break;
        runEls.push(children[j]);
        runImgs.push(...more);
        j++;
      }

      const anchor = runEls[0];
      if (runImgs.length === 1) {
        const fig = makeFigure(runImgs[0]);
        anchor.parentNode?.insertBefore(fig, anchor);
      } else if (runImgs.length === 2) {
        const pair = document.createElement("div");
        pair.className = "img-pair";
        runImgs.forEach((im) => pair.appendChild(makeFigure(im)));
        anchor.parentNode?.insertBefore(pair, anchor);
      } else {
        const grid = document.createElement("div");
        grid.className = "photo-grid";
        runImgs.forEach((im) => grid.appendChild(makeFigure(im)));
        anchor.parentNode?.insertBefore(grid, anchor);
      }
      runEls.forEach((el) => el.remove());
      idx = j;
    }

    // Also auto-enhance any remaining images that share a <p> with text (e.g. no blank line in Obsidian)
    const remainingImgs = Array.from(
      root.querySelectorAll<HTMLImageElement>("img:not(.ink-embed)")
    ).filter((im) => !im.closest("figure"));
    for (const im of remainingImgs) {
      const parentP = im.closest("p");
      const fig = makeFigure(im);
      if (parentP && parentP.parentNode) {
        parentP.parentNode.insertBefore(fig, parentP);
      }
    }

    // Wire click-to-zoom lightbox on all non-ink images inside the note
    const allNoteImgs = Array.from(
      root.querySelectorAll<HTMLImageElement>("img:not(.ink-embed)")
    );
    const imgClickCleanups: Array<() => void> = [];
    allNoteImgs.forEach((img, imgIndex) => {
      img.classList.add("zoomable");
      const onImgClick = () => {
        const items: LightboxImage[] = allNoteImgs.map((el) => ({
          src: el.currentSrc || el.getAttribute("src") || "",
          caption: getCleanCaption(el),
          exif: el.naturalWidth > 0 && el.naturalHeight > 0 ? `${el.naturalWidth} × ${el.naturalHeight}` : "",
        }));
        setLightboxList(items);
        setLightboxIdx(imgIndex);
      };
      img.addEventListener("click", onImgClick);
      imgClickCleanups.push(() => img.removeEventListener("click", onImgClick));
    });

    return () => {
      mermaidCancelled = true;
      mermaidObserver?.disconnect();
      calloutHandlers.forEach((fn) => fn());
      copyHandlers.forEach((fn) => fn());
      clearTimeout(hashTimer);
      window.removeEventListener("hashchange", scrollToCurrentHash);
      headingHandlers.forEach((fn) => fn());
      audioCleanups.forEach((fn) => fn());
      imgClickCleanups.forEach((fn) => fn());
    };
  }, [html, note.slug]);

  // Sync native <dialog> lightbox state + keyboard arrows
  useEffect(() => {
    const dlg = lightboxRef.current;
    if (!dlg) return;
    if (lightboxIdx !== null) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [lightboxIdx]);

  useEffect(() => {
    if (lightboxIdx === null || lightboxList.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setLightboxIdx((lightboxIdx - 1 + lightboxList.length) % lightboxList.length);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setLightboxIdx((lightboxIdx + 1) % lightboxList.length);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setLightboxIdx(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIdx, lightboxList.length]);

  // --- Internal link click interception + hover popovers ---
  useEffect(() => {
    const root = contentRef.current;
    if (!root) return;

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = (e.target as HTMLElement).closest("a");
      if (!target) return;
      const href = target.getAttribute("href") ?? "";
      // Internal note links → SPA navigation (clean paths & legacy ?p=slug)
      if (
        target.classList.contains("internal-link") ||
        href.startsWith("/?p=") ||
        (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/?") && !href.startsWith("/api/") && !href.startsWith("/content-assets/"))
      ) {
        e.preventDefault();
        if (target.getAttribute("data-broken") === "true") return;
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        navigate(href);
        return;
      }
      // Tag links
      if (href.startsWith("/?tag=")) {
        e.preventDefault();
        const url = new URL(href, window.location.origin);
        const tag = url.searchParams.get("tag");
        if (tag) navigate(`/?tag=${encodeURIComponent(tag)}`);
        return;
      }
      // Heading anchors → smooth scroll
      if (href.startsWith("#")) {
        e.preventDefault();
        const id = href.slice(1);
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          history.replaceState(null, "", `#${id}`);
        }
        return;
      }
      // External links → open in new tab
      if (
        href.startsWith("http") &&
        !href.includes(window.location.hostname)
      ) {
        e.preventDefault();
        window.open(href, "_blank", "noopener,noreferrer");
      }
    };

    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("click", onClick);
    };
  }, [html]);

  const dateStr = note.publishDate
    ? new Date(note.publishDate).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })
    : null;

  return (
    <div className="vault-fade-in">
      {/* Top header matching ellie.wtf & Black Notes */}
      <header className="bn-home-head">
        <div className="bn-home-top">
          <VaultLink href="/" className="bn-site-title">
            xnocode<span className="bn-cursor" aria-hidden="true">~</span>
          </VaultLink>
          <span className="bn-current-path">~/notes/{note.slug}</span>
        </div>
        <nav className="bn-home-nav" aria-label="Site">
          <VaultLink href="/">notes</VaultLink>
          <VaultLink href="/?view=photos">photos</VaultLink>
          <button
            type="button"
            onClick={() => useUIStore.getState().setSearchOpen(true)}
          >
            search
          </button>
          <a
            href="https://github.com/xnocode"
            target="_blank"
            rel="noopener noreferrer"
          >
            github
          </a>
        </nav>
      </header>

      <article className="mt-6">
      {/* Title block — exact Black Notes article header */}
      <header className="mb-8">
        <h1 className="font-sans text-[clamp(1.25rem,4vw,1.5rem)] font-bold leading-snug tracking-[-0.02em] text-[var(--fg-strong)]">
          {note.title}
        </h1>

        {(dateStr || note.tags.length > 0 || note.author) && (
          <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 font-mono text-[0.875rem] text-[var(--fg-dim)]">
            {dateStr && (
              <span className="text-[1rem] text-[var(--fg-dim)]">
                {dateStr}
              </span>
            )}
            {note.tags.length > 0 && (
              <span className="text-[0.8rem] whitespace-nowrap">
                <span className="text-[var(--fg-faint)]">[</span>
                {note.tags.slice(0, 6).map((t, i) => (
                  <span key={t}>
                    {i > 0 && <span className="text-[var(--fg-faint)]">, </span>}
                    <span className="text-[var(--fg-dim)]">{t}</span>
                  </span>
                ))}
                <span className="text-[var(--fg-faint)]">]</span>
              </span>
            )}
          </div>
        )}
      </header>

      {/* Floating bottom-right section menu (portaled to body) */}
      <NoteIndex items={tocItems} />

      {/* Content */}
      <>
        <div className="min-w-0">
          <div
            ref={contentRef}
            id="note-content"
            className="vault-prose max-w-[72ch]"
            dangerouslySetInnerHTML={htmlObj}
          />
          <CodeBlockRunner key={note.slug} />

          {/* Related notes + clean footer (exact ellie.wtf layout) */}
          {(() => {
            const bySlug = new Map(allNotes.map((n) => [n.slug, n]));
            const seen = new Set<string>([note.slug]);
            const related: Array<{ slug: string; title: string; path: string; date?: string | null }> = [];

            for (const b of note.backlinks) {
              if (seen.has(b.slug)) continue;
              seen.add(b.slug);
              const meta = bySlug.get(b.slug);
              related.push({
                slug: b.slug,
                title: b.title,
                path: b.path,
                date: meta?.publishDate || meta?.updatedAt || null,
              });
            }

            if (related.length < 5 && note.tags.length > 0) {
              const tagSet = new Set(note.tags);
              const sameTag = allNotes
                .filter((n) => !seen.has(n.slug) && n.tags.some((t) => tagSet.has(t)))
                .sort((a, b) =>
                  (b.updatedAt || b.publishDate || "").localeCompare(
                    a.updatedAt || a.publishDate || ""
                  )
                );
              for (const n of sameTag) {
                if (related.length >= 5) break;
                seen.add(n.slug);
                related.push({
                  slug: n.slug,
                  title: n.title,
                  path: n.path,
                  date: n.publishDate || n.updatedAt || null,
                });
              }
            }

            const formatShort = (iso?: string | null) => {
              if (!iso) return "";
              const d = new Date(iso);
              if (Number.isNaN(d.getTime())) return "";
              return d.toLocaleDateString("en-US", {
                month: "short",
                day: "2-digit",
                year: "numeric",
              });
            };

            return related.length > 0 ? (
              <aside className="mt-14">
                <h2 className="mb-3 font-sans text-[1.15rem] font-bold text-[var(--fg-strong)]">
                  Related notes
                </h2>
                <ul className="flex flex-col gap-1.5">
                  {related.map((r) => (
                    <li
                      key={r.slug}
                      className="flex items-baseline justify-between gap-4 border-l-2 border-[var(--line)] py-1.5 pl-3 transition-colors hover:border-[var(--fg-dim)]"
                    >
                      <VaultLink
                        href={pathToNoteHref(r.path)}
                        data-slug={r.slug}
                        className="text-[0.9rem] text-[var(--fg)] transition-colors hover:text-[var(--fg-strong)]"
                      >
                        {r.title}
                      </VaultLink>
                      {r.date && (
                        <time
                          dateTime={r.date}
                          className="shrink-0 font-mono text-[0.8rem] text-[var(--fg-dim)] tabular-nums"
                        >
                          {formatShort(r.date)}
                        </time>
                      )}
                    </li>
                  ))}
                </ul>
              </aside>
            ) : null;
          })()}

          <footer className="mt-14 border-t border-[var(--line)] pt-5 font-mono text-[0.8rem] text-[var(--fg-dim)]">
            © 2026 xnocode
          </footer>
        </div>
      </>

      {/* Full-screen Black Notes lightbox for images inside this note */}
      <dialog
        ref={lightboxRef}
        className={`lightbox ${lightboxIdx !== null && (lightboxList[lightboxIdx]?.caption || lightboxList[lightboxIdx]?.exif) ? "has-caption" : ""}`}
        aria-label="Image viewer"
        onClick={(e) => {
          if (e.target === lightboxRef.current) setLightboxIdx(null);
        }}
        onCancel={(e) => {
          e.preventDefault();
          setLightboxIdx(null);
        }}
      >
        {lightboxIdx !== null && lightboxList[lightboxIdx] && (
          <>
            <img
              src={lightboxList[lightboxIdx].src}
              alt={lightboxList[lightboxIdx].caption}
            />
            <button
              type="button"
              className="lightbox-close"
              aria-label="Close (Escape)"
              onClick={() => setLightboxIdx(null)}
            >
              ×
            </button>
            {lightboxList.length > 1 && (
              <>
                <button
                  type="button"
                  className="lightbox-prev"
                  aria-label="Previous image"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + lightboxList.length) % lightboxList.length
                    )
                  }
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="lightbox-next"
                  aria-label="Next image"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % lightboxList.length)
                  }
                >
                  ›
                </button>
                <span className="lightbox-counter">
                  {lightboxIdx + 1} / {lightboxList.length}
                </span>
              </>
            )}
            <div className="lightbox-caption">
              <span className="lightbox-text">
                {lightboxList[lightboxIdx].caption}
              </span>
            </div>
          </>
        )}
      </dialog>
      </article>
    </div>
  );
}
