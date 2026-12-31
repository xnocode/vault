import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { GoogleAnalytics } from "@next/third-parties/google";
import { PwaRegister } from "@/components/vault/pwa";
import { OfflineIndicator } from "@/components/vault/offline-indicator";

export const metadata: Metadata = {
  metadataBase: new URL("https://xnocode.vercel.app"),
  title: "xnocode",
  description:
    "Personal knowledge vault. Notes, essays, and ideas grown in Obsidian and published with a single command.",
  keywords: [
    "digital vault",
    "obsidian",
    "second brain",
    "notes",
    "zettelkasten",
    "knowledge graph",
  ],
  authors: [{ name: "xnocode" }],
  icons: {
    icon: [
      { url: "/favicon-48x48.png?v=2", sizes: "48x48", type: "image/png" },
      { url: "/favicon-96x96.png?v=2", sizes: "96x96", type: "image/png" },
      { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
    ],
    shortcut: "/favicon-48x48.png?v=2",
    apple: "/apple-touch-icon.png?v=2",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "xnocode",
  },
  manifest: "/manifest.webmanifest",
  alternates: {
    types: {
      "application/rss+xml": "/api/rss",
    },
  },
  openGraph: {
    title: "xnocode",
    description: "Notes grown in Obsidian, published with a single command.",
    siteName: "xnocode",
    url: "https://xnocode.vercel.app/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "xnocode",
    description: "Notes grown in Obsidian, published with a single command.",
  },
  verification: {
    google: "DGFnNHgwU1P5kvjfZqOX-Ac8UnDXpHewT6wDAUgm4Ns",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <head>
        {/* Black Notes typography loaded via Google Fonts stylesheet (avoids Next 16 Turbopack next/font/google bug) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono:ital,wght@0,400..700;1,400..700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
        />
        {/* Deep-link boot veil — the page is static and always ships the home
            view; when a note/view link is opened directly (?p=, ?view=, ?tag=,
            ?q=), hide the app until the client router renders the right view,
            so home never flashes first. Safety-removed after 4s no matter what. */}
        <script
          id="vault-boot"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(location.pathname!=='/'||/[?&](p|view|tag|q)=[^&]/.test(location.search)){var c=document.documentElement.classList;c.add('vault-boot');setTimeout(function(){c.remove('vault-boot');},800);}}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "xnocode",
              alternateName: ["xnocode~", "xnocode.vercel.app"],
              url: "https://xnocode.vercel.app/",
              description:
                "A quiet corner of the internet for notes, essays, photos, and ideas.",
              author: {
                "@type": "Person",
                name: "Ridoy",
                url: "https://github.com/xnocode",
              },
            }),
          }}
        />
      </head>
      <body className="antialiased bg-background text-foreground font-sans">
        {children}
        <Toaster />
        <PwaRegister />
        <OfflineIndicator />

        {process.env.NEXT_PUBLIC_GA_ID && (
          <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />
        )}
      </body>
    </html>
  );
}
