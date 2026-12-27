import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: false,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source:
          "/:path((?!api|_next|notes|content-assets|favicon\\.svg|icon-.*|apple-touch-icon\\.png|manifest\\.webmanifest|opengraph-image|sitemap\\.xml|robots\\.txt|sw\\.js).*)",
        destination: "/",
      },
    ];
  },
};

export default nextConfig;
