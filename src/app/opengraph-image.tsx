import { ImageResponse } from "next/og";

export const alt = "xnocode — digital notes";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          justifyContent: "center",
          padding: "0 96px",
          backgroundColor: "#000000",
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          fontFamily: "monospace",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
          }}
        >
          <div
            style={{
              width: 14,
              height: 22,
              backgroundColor: "#fafafa",
            }}
          />
          <span
            style={{
              fontSize: 22,
              color: "#71717a",
              letterSpacing: 6,
            }}
          >
            ~
          </span>
        </div>
        <div
          style={{
            fontSize: 148,
            fontWeight: 700,
            color: "#fafafa",
            marginTop: 28,
            lineHeight: 1,
            display: "flex",
            alignItems: "baseline",
          }}
        >
          xnocode
          <span style={{ color: "#71717a", marginLeft: 10 }}>~</span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginTop: 32,
          }}
        >
          <span style={{ fontSize: 26, color: "#a1a1aa" }}>
            notes, essays &amp; ideas in one black page.
          </span>
        </div>
      </div>
    ),
    size
  );
}
