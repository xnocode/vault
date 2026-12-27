/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
import type { Metadata } from "next";
import { listNotes } from "@/lib/notes";
import HomePage from "../page";

export const dynamic = "force-static";
export const dynamicParams = false;

export async function generateStaticParams() {
  const notes = await listNotes();
  return notes.map((n) => ({ slug: n.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const notes = await listNotes();
  const note = notes.find((n) => n.slug === slug);

  if (!note) {
    return {
      title: "Not Found · xnocode~",
    };
  }

  const title = `${note.title} · xnocode~`;
  const description =
    note.description?.trim() ||
    `${note.title} on xnocode~`;
  const dateLabel = note.publishDate
    ? new Date(note.publishDate).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "";

  const ogParams = new URLSearchParams({
    title: note.title,
    slug: note.slug,
  });
  if (dateLabel) ogParams.set("date", dateLabel);
  const ogUrl = `/api/og?${ogParams.toString()}`;
  const canonicalUrl = `https://xnocode.vercel.app/${note.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "xnocode",
      type: "article",
      images: [
        {
          url: ogUrl,
          width: 1200,
          height: 630,
          alt: note.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogUrl],
    },
  };
}

export default HomePage;
