import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { SITE_LOCK_COOKIE, verifyUnlockToken } from "@/lib/site-lock";
import type { NoteSummary } from "@/lib/notes";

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

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SITE_LOCK_COOKIE)?.value;
  const ok = await verifyUnlockToken(token);
  if (!ok) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: PRIVATE_HEADERS }
    );
  }

  try {
    const rows = await db.note.findMany({
      where: { visibility: "private" },
      orderBy: [{ publishDate: "desc" }, { updatedAt: "desc" }],
      select: {
        slug: true,
        title: true,
        description: true,
        tags: true,
        aliases: true,
        wordCount: true,
        visibility: true,
        publishDate: true,
        createdAt: true,
        updatedAt: true,
        path: true,
        folder: true,
      },
    });

    const notes: NoteSummary[] = rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      description: r.description,
      author: null,
      tags: parseJsonArray<string[]>(r.tags, []),
      aliases: parseJsonArray<string[]>(r.aliases, []),
      wordCount: r.wordCount,
      visibility: "private",
      publishDate: r.publishDate ? r.publishDate.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      path: r.path,
      folder: r.folder,
    }));

    return NextResponse.json({ notes }, { headers: PRIVATE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: "Unable to load notes." },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
