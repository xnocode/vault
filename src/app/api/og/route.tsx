/**
 * Copyright (c) 2026 xnocode. All rights reserved.
 * Source-Available License applies. See LICENSE file in repository root.
 */
import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

/**
 * Generates a pure-black monochrome Open Graph card (1200x630) for individual
 * notes shared on WhatsApp, Discord, X, Telegram, etc.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawTitle = (searchParams.get("title") ?? "xnocode~").trim();
  const title = rawTitle.slice(0, 90);
  const slug = (searchParams.get("slug") ?? "").trim().slice(0, 60);
  const date = (searchParams.get("date") ?? "").trim().slice(0, 32);

  const fontSize =
    title.length > 52 ? 56 : title.length > 32 ? 68 : 82;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "76px 96px",
          backgroundColor: "#000000",
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          fontFamily: "monospace",
        }}
      >
        {/* Top breadcrumb */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", fontSize: 32, fontWeight: 700, color: "#fafafa" }}>
            <span>xnocode</span>
            <span style={{ color: "#71717a", marginLeft: 4 }}>~</span>
          </div>
          {slug && (
            <span style={{ fontSize: 22, color: "#52525b" }}>
              ~/notes/{slug}
            </span>
          )}
        </div>

        {/* Center note title */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 20,
          }}
        >
          <div
            style={{
              fontSize,
              fontWeight: 700,
              color: "#fafafa",
              lineHeight: 1.12,
              letterSpacing: -1,
            }}
          >
            {title}
          </div>
        </div>

        {/* Bottom metadata */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid #262626",
            paddingTop: 24,
            fontSize: 22,
            color: "#71717a",
          }}
        >
          <span>{date || "xnocode.vercel.app"}</span>
          <span>xnocode.vercel.app</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
