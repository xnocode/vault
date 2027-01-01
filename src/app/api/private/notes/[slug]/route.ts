import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { SITE_LOCK_COOKIE, verifyUnlockToken } from "@/lib/site-lock";
import type { NoteDetail } from "@/lib/notes";
import { renderMarkdown, type WikiLinkTarget } from "@/lib/markdown";

export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

function parseJsonArray<T>(raw: string, fallback: T): T {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const token = request.cookies.get(SITE_LOCK_COOKIE)?.value;
  const ok = await verifyUnlockToken(token);
  if (!ok) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: PRIVATE_HEADERS }
    );
  }

  const { slug } = await context.params;
  if (!slug || typeof slug !== "string") {
    return NextResponse.json(
      { error: "Invalid slug" },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  try {
    const row = await db.note.findFirst({
      where: { slug, visibility: "private" },
    });

    if (!row) {
      return NextResponse.json(
        { error: "Not found" },
        { status: 404, headers: PRIVATE_HEADERS }
      );
    }

    let html = row.html;
    let links = parseJsonArray<WikiLinkTarget[]>(row.links, []);

    // scripts/publish.ts backs up private notes with raw markdown in `content` and html: ""
    if ((!html || !html.trim()) && row.content) {
      const rendered = await renderMarkdown(row.content, {
        slugs: new Set<string>(),
        aliasToSlug: new Map<string, string>(),
        noteMeta: new Map(),
      });
      html = rendered.html;
      if (rendered.links.length > 0) links = rendered.links;
    }

    const note: NoteDetail = {
      slug: row.slug,
      title: row.title,
      description: row.description,
      author: null,
      tags: parseJsonArray<string[]>(row.tags, []),
      aliases: parseJsonArray<string[]>(row.aliases, []),
      wordCount: row.wordCount,
      visibility: "private",
      publishDate: row.publishDate ? row.publishDate.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      path: row.path,
      folder: row.folder,
      html,
      links,
      backlinks: [],
      related: [],
    };

    return NextResponse.json(note, { headers: PRIVATE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to load note." },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
