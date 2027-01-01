"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { NoteView } from "@/components/vault/note-view";
import { NotFoundView } from "@/components/vault/views";
import type { NoteDetail, NoteSummary, GraphData } from "@/lib/notes";

export const PRIVATE_SESSION_KEY = "vault:session";

// Shared in-memory cache so revisited notes and hovered links render in 0ms.
const noteCache = new Map<string, NoteDetail>();
const inflight = new Map<string, Promise<NoteDetail | null>>();

export function clearPrivateNoteCache() {
  for (const [slug, note] of noteCache.entries()) {
    if (note.visibility === "private") {
      noteCache.delete(slug);
    }
  }
}

function hasUnlockedSession(): boolean {
  try {
    return typeof window !== "undefined" && sessionStorage.getItem(PRIVATE_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export async function fetchNoteDetail(slug: string): Promise<NoteDetail | null> {
  const cached = noteCache.get(slug);
  if (cached) return cached;

  const existing = inflight.get(slug);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const staticRes = await fetch(`/notes/${encodeURIComponent(slug)}.json`);
      if (staticRes.ok) {
        const note = (await staticRes.json()) as NoteDetail;
        if (note && note.slug) {
          noteCache.set(slug, note);
          return note;
        }
      }
      if (hasUnlockedSession()) {
        const privRes = await fetch(`/api/private/notes/${encodeURIComponent(slug)}`, {
          cache: "no-store",
        });
        if (privRes.ok) {
          const note = (await privRes.json()) as NoteDetail;
          if (note && note.slug) {
            noteCache.set(slug, note);
            return note;
          }
        }
      }
      return null;
    } catch {
      return null;
    } finally {
      inflight.delete(slug);
    }
  })();

  inflight.set(slug, promise);
  return promise;
}

/**
 * Loads a note on demand from /notes/<slug>.json with an in-memory cache
 * for instant repeat navigation.
 */
export function NoteLoader({
  slug,
  graph,
  allNotes = [],
}: {
  slug: string;
  graph?: GraphData;
  allNotes?: NoteSummary[];
}) {
  const [prevSlug, setPrevSlug] = useState(slug);
  const [note, setNote] = useState<NoteDetail | null>(() => noteCache.get(slug) ?? null);
  const [failed, setFailed] = useState(false);

  if (slug !== prevSlug) {
    setPrevSlug(slug);
    setNote(noteCache.get(slug) ?? null);
    setFailed(false);
  }

  useEffect(() => {
    if (noteCache.has(slug)) return;

    let cancelled = false;
    fetchNoteDetail(slug).then((loaded) => {
      if (cancelled) return;
      if (loaded) setNote(loaded);
      else setFailed(true);
    });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (note) return <NoteView note={note} graph={graph} allNotes={allNotes} />;
  if (failed) return <NotFoundView slug={slug} />;

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading note…</span>
      </div>
    </div>
  );
}
